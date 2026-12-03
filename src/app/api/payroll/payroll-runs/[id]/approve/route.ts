import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import PayrollRun from '@/models/PayrollRun';
import PayrollDetail from '@/models/PayrollDetail';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { getAuthenticatedUser, isSameOriginRequest } from '@/lib/admin-auth';

export const POST = withErrorHandler(async (
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) => {
  if (!isSameOriginRequest(request)) throw new ApiError('Invalid request origin.', 403);
  const user = await getAuthenticatedUser(request);
  if (!user) throw new ApiError('Admin sign-in required.', 401);
  if (user.role !== 'systemAdmin' && user.role !== 'payrollManager') {
    throw new ApiError('Payroll manager access is required.', 403);
  }

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError('Invalid payroll run.', 400);
  await connectToDatabase();
  const run = await PayrollRun.findById(id);
  if (!run) throw new ApiError('Payroll run not found.', 404);
  if (run.status !== 'Review') {
    throw new ApiError('Only a payroll preview can be approved and locked.', 409);
  }
  if (await PayrollDetail.countDocuments({ run: run._id }) === 0) {
    throw new ApiError('The payroll preview has no employee details to approve.', 409);
  }

  run.status = 'Closed';
  run.approvedBy = user.username;
  run.approvedAt = new Date();
  await run.save();
  return NextResponse.json(run);
});
