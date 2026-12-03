import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import PayrollRun from '@/models/PayrollRun';
import PayrollDetail from '@/models/PayrollDetail';
import PointTask from '@/models/PointTask';
import CommissionSale from '@/models/CommissionSale';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { getAuthenticatedUser, isSameOriginRequest } from '@/lib/admin-auth';

export const DELETE = withErrorHandler(async (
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
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const run = await PayrollRun.findById(id).session(session);
      if (!run) throw new ApiError('Payroll run not found.', 404);
      if (run.status !== 'Open' && run.status !== 'Review') {
        throw new ApiError(
          'Only open or unapproved payroll runs can be deleted. Approved and paid runs are retained for payroll history.',
          409
        );
      }

      await PayrollDetail.deleteMany({ run: run._id }, { session });
      await PointTask.updateMany(
        { payrollRun: run._id },
        { $set: { payrollRun: null } },
        { session }
      );
      await CommissionSale.updateMany(
        { payrollRun: run._id },
        { $set: { payrollRun: null } },
        { session }
      );
      await run.deleteOne({ session });
    });
  } finally {
    await session.endSession();
  }

  return NextResponse.json({ message: 'Payroll run deleted.' });
});
