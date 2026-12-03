import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import PayrollRun from '@/models/PayrollRun';
import PayrollDetail from '@/models/PayrollDetail';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { getAuthenticatedUser, isSameOriginRequest } from '@/lib/admin-auth';

export const POST = withErrorHandler(async (
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) => {
  if (!isSameOriginRequest(req)) throw new ApiError('Invalid request origin.', 403);
  const user = await getAuthenticatedUser(req);
  if (!user) throw new ApiError('Admin sign-in required.', 401);
  if (user.role !== 'systemAdmin' && user.role !== 'payrollManager') {
    throw new ApiError('Payroll manager access is required.', 403);
  }

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError('Invalid payroll run.', 400);
  }

  await connectToDatabase();
  const run = await PayrollRun.findById(id);
  if (!run) throw new ApiError('Payroll run not found.', 404);
  if (run.status !== 'Closed') {
    throw new ApiError('Only a closed payroll run can be marked paid.', 409);
  }

  const detailCount = await PayrollDetail.countDocuments({ run: run._id });
  if (detailCount === 0) {
    throw new ApiError('Compute this payroll run before marking it paid.', 409);
  }

  run.status = 'Paid';
  run.datePaid = new Date();
  await run.save();
  return NextResponse.json(run);
});
