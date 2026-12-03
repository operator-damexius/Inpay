import { NextResponse } from 'next/server';
import PointTask from '@/models/PointTask';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { getPointTaskEmployee } from '@/lib/point-task-employee';

export const GET = withErrorHandler(async (request: Request) => {
  const employee = await getPointTaskEmployee(request);
  if (!employee) throw new ApiError('Sign in with your employee ID and attendance PIN.', 401);

  const tasks = await PointTask.find({ employee: employee._id })
    .select('title instructions points status employeeNote reviewNote submittedAt reviewedAt createdAt')
    .sort({ createdAt: -1 })
    .lean();
  return NextResponse.json(tasks);
});
