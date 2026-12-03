import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { isSameOriginRequest } from '@/lib/admin-auth';
import { verifyKioskCredentials } from '@/lib/attendance-auth';
import {
  findOpenShift,
  getAttendanceSummary,
  getRecentAttendance,
  recordAttendance,
  type AttendanceAction,
} from '@/lib/attendance-record';

const INVALID_CREDENTIALS = 'Employee ID or PIN is incorrect.';

export const POST = withErrorHandler(async (request: Request) => {
  if (!isSameOriginRequest(request)) throw new ApiError('Invalid request origin.', 403);

  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null) {
    throw new ApiError('Enter your employee ID and PIN.', 400);
  }
  const values = body as Record<string, unknown>;
  const employeeNo = typeof values.employeeNo === 'string' ? values.employeeNo.trim() : '';
  const pin = typeof values.pin === 'string' ? values.pin : '';
  const requestedAction = values.action;

  await connectToDatabase();
  const employee = await verifyKioskCredentials(employeeNo, pin);
  if (!employee) throw new ApiError(INVALID_CREDENTIALS, 401);

  let action: AttendanceAction;
  if (requestedAction === 'time_in' || requestedAction === 'time_out') {
    action = requestedAction;
  } else {
    const openShift = await findOpenShift(employee._id);
    action = openShift ? 'time_out' : 'time_in';
  }

  const { record, settings } = await recordAttendance(employee._id, action);
  const recent = await getRecentAttendance(employee._id);

  return NextResponse.json({
    employee: {
      employeeNo: employee.employeeNo,
      name: `${employee.firstname} ${employee.lastname}`,
    },
    action,
    nextAction: action === 'time_in' ? 'time_out' : 'time_in',
    record: {
      workDate: record.workDate,
      timeIn: record.timeIn ?? null,
      timeOut: record.timeOut ?? null,
    },
    summary: getAttendanceSummary(record, settings),
    recent,
  });
});
