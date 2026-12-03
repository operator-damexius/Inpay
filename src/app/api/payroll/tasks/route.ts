import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import Employee from '@/models/Employee';
import PointTask from '@/models/PointTask';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { getAuthenticatedUser, isSameOriginRequest } from '@/lib/admin-auth';

async function requirePayrollAccess(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) throw new ApiError('Admin sign-in required.', 401);
  if (user.role !== 'systemAdmin' && user.role !== 'payrollManager') {
    throw new ApiError('Payroll manager access is required.', 403);
  }
}

export const GET = withErrorHandler(async (request: Request) => {
  await requirePayrollAccess(request);
  await connectToDatabase();
  const tasks = await PointTask.find()
    .populate('employee', 'employeeNo firstname lastname')
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();
  return NextResponse.json(tasks);
});

export const POST = withErrorHandler(async (request: Request) => {
  if (!isSameOriginRequest(request)) throw new ApiError('Invalid request origin.', 403);
  await requirePayrollAccess(request);
  await connectToDatabase();
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiError('Task details are invalid.', 400);
  }
  const values = body as Record<string, unknown>;
  const employeeId = typeof values.employeeId === 'string' ? values.employeeId : '';
  const title = typeof values.title === 'string' ? values.title.trim() : '';
  const instructions = typeof values.instructions === 'string' ? values.instructions.trim() : '';
  const points = Number(values.points);
  if (!mongoose.isValidObjectId(employeeId)) throw new ApiError('Choose a valid employee.', 400);
  if (!title || title.length > 160) throw new ApiError('Enter a task title up to 160 characters.', 400);
  if (instructions.length > 1000) throw new ApiError('Instructions must be 1,000 characters or fewer.', 400);
  if (!Number.isFinite(points) || points <= 0 || points > 1000000) {
    throw new ApiError('Points must be greater than zero and no more than 1,000,000.', 400);
  }

  const employee = await Employee.findById(employeeId).select('payMethod isActive');
  if (!employee || !employee.isActive) throw new ApiError('Choose an active employee.', 404);
  if (employee.payMethod !== 'points') {
    throw new ApiError('Tasks can only be assigned to point-based employees.', 400);
  }

  const task = await PointTask.create({
    employee: employee._id,
    title,
    instructions,
    points,
  });
  await task.populate('employee', 'employeeNo firstname lastname');
  return NextResponse.json(task, { status: 201 });
});
