import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import Employee from '@/models/Employee';
import PointTask from '@/models/PointTask';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { getAuthenticatedUser, isSameOriginRequest } from '@/lib/admin-auth';
import { isPointTaskPaymentType, supportsTaskPayment } from '@/lib/pay-methods';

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
  return NextResponse.json(tasks.map((task) => ({
    ...task,
    paymentType: task.paymentType ?? 'points',
    fixedPay: task.fixedPay ?? 0,
    unitRate: task.unitRate ?? 0,
  })));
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
  const paymentType = values.paymentType === undefined ? 'points' : values.paymentType;
  if (!mongoose.isValidObjectId(employeeId)) throw new ApiError('Choose a valid employee.', 400);
  if (!title || title.length > 160) throw new ApiError('Enter a task title up to 160 characters.', 400);
  if (instructions.length > 1000) throw new ApiError('Instructions must be 1,000 characters or fewer.', 400);
  if (!isPointTaskPaymentType(paymentType)) {
    throw new ApiError('Choose a valid task payment type.', 400);
  }
  const points = Number(values.points ?? 0);
  const fixedPay = Number(values.fixedPay ?? 0);
  const unitRate = Number(values.unitRate ?? 0);
  if (!Number.isFinite(points) || points < 0 || points > 1000000) {
    throw new ApiError('Points must be between 0 and 1,000,000.', 400);
  }
  if (!Number.isFinite(fixedPay) || fixedPay < 0 || fixedPay > 100000000) {
    throw new ApiError('Task amount must be between 0 and 100,000,000.', 400);
  }
  if (!Number.isFinite(unitRate) || unitRate < 0 || unitRate > 100000000) {
    throw new ApiError('Unit rate must be between 0 and 100,000,000.', 400);
  }
  if (paymentType === 'points' && points <= 0) {
    throw new ApiError('Points must be greater than zero.', 400);
  }
  if (paymentType === 'fixed' && fixedPay <= 0) {
    throw new ApiError('Enter a positive amount per task.', 400);
  }
  if (paymentType === 'piece' && unitRate <= 0) {
    throw new ApiError('Enter a positive rate per unit.', 400);
  }

  const employee = await Employee.findById(employeeId).select('payMethod isActive');
  if (!employee || !employee.isActive) throw new ApiError('Choose an active employee.', 404);
  if (!supportsTaskPayment(employee.payMethod, paymentType)) {
    throw new ApiError('This employee pay method does not support the selected task payment type.', 400);
  }

  const task = await PointTask.create({
    employee: employee._id,
    title,
    instructions,
    paymentType,
    points,
    fixedPay,
    unitRate,
  });
  await task.populate('employee', 'employeeNo firstname lastname');
  return NextResponse.json(task, { status: 201 });
});
