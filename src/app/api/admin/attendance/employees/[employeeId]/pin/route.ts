import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import AttendancePin from '@/models/AttendancePin';
import Employee from '@/models/Employee';
import { connectToDatabase } from '@/lib/mongoose';
import { hashAttendancePin } from '@/lib/attendance-pin';
import { hasRole, isSameOriginRequest } from '@/lib/admin-auth';
import { ApiError, withErrorHandler } from '@/lib/api-handler';

export const PUT = withErrorHandler(async (
  request: Request,
  { params }: { params: Promise<{ employeeId: string }> }
) => {
  if (!(await hasRole(request, ['payrollManager']))) {
    return NextResponse.json({ error: 'Payroll manager access is required.' }, { status: 403 });
  }
  if (!isSameOriginRequest(request)) throw new ApiError('Invalid request origin.', 403);

  const { employeeId } = await params;
  if (!mongoose.isValidObjectId(employeeId)) {
    throw new ApiError('Select a valid employee.', 400);
  }
  const body = await request.json().catch(() => null);
  if (typeof body?.pin !== 'string' || !/^\d{4}$/.test(body.pin)) {
    throw new ApiError('Attendance PIN must be exactly 4 digits.', 400);
  }

  await connectToDatabase();
  const employee = await Employee.findById(employeeId);
  if (!employee) throw new ApiError('Employee not found.', 404);
  if (!employee.isActive) throw new ApiError('Only active employees can have an attendance PIN.', 400);

  const { salt, hash } = hashAttendancePin(body.pin);
  await AttendancePin.findOneAndUpdate(
    { employee: employee._id },
    { employee: employee._id, pinSalt: salt, pinHash: hash },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  return NextResponse.json({ ok: true });
});

export const DELETE = withErrorHandler(async (
  request: Request,
  { params }: { params: Promise<{ employeeId: string }> }
) => {
  if (!(await hasRole(request, ['payrollManager']))) {
    return NextResponse.json({ error: 'Payroll manager access is required.' }, { status: 403 });
  }
  if (!isSameOriginRequest(request)) throw new ApiError('Invalid request origin.', 403);

  const { employeeId } = await params;
  if (!mongoose.isValidObjectId(employeeId)) {
    throw new ApiError('Select a valid employee.', 400);
  }
  await connectToDatabase();
  await AttendancePin.deleteOne({ employee: employeeId });
  return NextResponse.json({ ok: true });
});
