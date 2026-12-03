import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import PointTask from '@/models/PointTask';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { getAuthenticatedUser, isSameOriginRequest } from '@/lib/admin-auth';

export const PATCH = withErrorHandler(async (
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
  if (!mongoose.isValidObjectId(id)) throw new ApiError('Invalid task.', 400);
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiError('Task review is invalid.', 400);
  }
  const values = body as Record<string, unknown>;
  if (values.action !== 'approve' && values.action !== 'reject') {
    throw new ApiError('Choose whether to approve or return the task.', 400);
  }
  const reviewNote = typeof values.reviewNote === 'string' ? values.reviewNote.trim() : '';
  if (reviewNote.length > 500) throw new ApiError('Review notes must be 500 characters or fewer.', 400);
  await connectToDatabase();

  const task = await PointTask.findOneAndUpdate(
    { _id: id, status: 'Submitted', payrollRun: null },
    {
      $set: {
        status: values.action === 'approve' ? 'Approved' : 'Rejected',
        reviewNote,
        reviewedAt: new Date(),
      },
    },
    { new: true, runValidators: true }
  ).populate('employee', 'employeeNo firstname lastname');
  if (!task) throw new ApiError('Only submitted tasks that are not in payroll can be reviewed.', 409);
  return NextResponse.json(task);
});
