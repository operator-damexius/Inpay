import { NextResponse } from 'next/server';
import AttendancePin from '@/models/AttendancePin';
import Employee from '@/models/Employee';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { isSameOriginRequest } from '@/lib/admin-auth';
import { verifyKioskCredentials } from '@/lib/attendance-auth';
import { getPointTaskEmployee } from '@/lib/point-task-employee';
import { supportsAnyTaskPayment } from '@/lib/pay-methods';
import {
  createEmployeeTaskSession,
  EMPLOYEE_TASK_SESSION_COOKIE,
  EMPLOYEE_TASK_SESSION_MAX_AGE,
  isEmployeeTaskAuthConfigured,
  refreshEmployeeTaskSession,
} from '@/lib/employee-task-auth';

const INVALID_CREDENTIALS = 'Employee ID or PIN is incorrect.';

export const POST = withErrorHandler(async (request: Request) => {
  if (!isSameOriginRequest(request)) throw new ApiError('Invalid request origin.', 403);
  if (!isEmployeeTaskAuthConfigured()) {
    throw new ApiError('Employee task sign-in is unavailable. Configure ADMIN_SESSION_SECRET first.', 503);
  }

  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiError('Enter your employee ID and 4-digit PIN.', 400);
  }
  const values = body as Record<string, unknown>;
  const employeeNo = typeof values.employeeNo === 'string' ? values.employeeNo.trim() : '';
  const pin = typeof values.pin === 'string' ? values.pin : '';
  if (!employeeNo || !/^\d{4}$/.test(pin)) {
    throw new ApiError('Enter your employee ID and 4-digit PIN.', 400);
  }

  await connectToDatabase();
  const verifiedEmployee = await verifyKioskCredentials(employeeNo, pin);
  if (!verifiedEmployee) throw new ApiError(INVALID_CREDENTIALS, 401);

  const employee = await Employee.findById(verifiedEmployee._id).select('payMethod');
  if (!employee || !supportsAnyTaskPayment(employee.payMethod)) {
    throw new ApiError('Task submissions are available only to employees with a task-based pay method.', 403);
  }
  const credential = await AttendancePin.findOne({ employee: employee._id }).select('pinHash');
  if (!credential) throw new ApiError(INVALID_CREDENTIALS, 401);

  const response = NextResponse.json({
    employee: {
      _id: verifiedEmployee._id,
      employeeNo: verifiedEmployee.employeeNo,
      firstname: verifiedEmployee.firstname,
      lastname: verifiedEmployee.lastname,
    },
  });
  response.cookies.set(
    EMPLOYEE_TASK_SESSION_COOKIE,
    createEmployeeTaskSession(verifiedEmployee._id, credential.pinHash),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: EMPLOYEE_TASK_SESSION_MAX_AGE,
    }
  );
  return response;
});

export const PATCH = withErrorHandler(async (request: Request) => {
  if (!isSameOriginRequest(request)) throw new ApiError('Invalid request origin.', 403);
  const employee = await getPointTaskEmployee(request);
  if (!employee) throw new ApiError('Your session has expired. Sign in again.', 401);

  const token = refreshEmployeeTaskSession(request);
  if (!token) throw new ApiError('Your session has expired. Sign in again.', 401);

  const response = NextResponse.json({ ok: true });
  response.cookies.set(EMPLOYEE_TASK_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: EMPLOYEE_TASK_SESSION_MAX_AGE,
  });
  return response;
});

export const DELETE = withErrorHandler(async (request: Request) => {
  if (!isSameOriginRequest(request)) throw new ApiError('Invalid request origin.', 403);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(EMPLOYEE_TASK_SESSION_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
  return response;
});
