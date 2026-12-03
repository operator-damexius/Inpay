import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import PointTask from '@/models/PointTask';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { isSameOriginRequest } from '@/lib/admin-auth';
import { getPointTaskEmployee } from '@/lib/point-task-employee';

export const POST = withErrorHandler(async (
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) => {
  if (!isSameOriginRequest(request)) throw new ApiError('Invalid request origin.', 403);
  const employee = await getPointTaskEmployee(request);
  if (!employee) throw new ApiError('Sign in with your employee ID and attendance PIN.', 401);

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError('Invalid task.', 400);
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiError('Task submission is invalid.', 400);
  }
  const values = body as Record<string, unknown>;
  const note = typeof values.note === 'string' ? values.note.trim() : '';
  if (note.length > 500) throw new ApiError('Notes must be 500 characters or fewer.', 400);

  const assignedTask = await PointTask.findOne({
    _id: id,
    employee: employee._id,
    status: { $in: ['Assigned', 'Rejected'] },
    payrollRun: null,
  }).select('paymentType status');
  if (!assignedTask) throw new ApiError('This task is no longer available for submission.', 409);

  let units: number | undefined;
  if (assignedTask.paymentType === 'piece') {
    units = Number(values.units);
    if (!Number.isFinite(units) || units <= 0 || units > 1000000) {
      throw new ApiError('Enter a quantity greater than zero and no more than 1,000,000.', 400);
    }
  }

  const task = await PointTask.findOneAndUpdate(
    {
      _id: id,
      employee: employee._id,
      status: assignedTask.status,
      paymentType: assignedTask.paymentType,
      payrollRun: null,
    },
    {
      $set: {
        status: 'Submitted',
        employeeNote: note,
        submittedAt: new Date(),
        ...(units !== undefined ? { units } : {}),
      },
      $unset: {
        reviewNote: 1,
        reviewedAt: 1,
        ...(units === undefined ? { units: 1 } : {}),
      },
    },
    { new: true, runValidators: true }
  );
  if (!task) {
    throw new ApiError('This task is no longer available for submission.', 409);
  }
  return NextResponse.json(task);
});
