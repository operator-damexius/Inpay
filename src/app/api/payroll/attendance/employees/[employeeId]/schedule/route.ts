import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import Employee from '@/models/Employee';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { isSameOriginRequest } from '@/lib/admin-auth';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const PUT = withErrorHandler(async (
  request: Request,
  { params }: { params: Promise<{ employeeId: string }> }
) => {
  if (!isSameOriginRequest(request)) throw new ApiError('Invalid request origin.', 403);
  const { employeeId } = await params;
  if (!mongoose.isValidObjectId(employeeId)) throw new ApiError('Select a valid employee.', 400);

  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiError('Shift schedule is invalid.', 400);
  }
  const values = body as Record<string, unknown>;
  const days = values.days;
  if (
    !Array.isArray(days) ||
    days.length === 0 ||
    days.some((day) => !Number.isInteger(day) || day < 0 || day > 6) ||
    new Set(days).size !== days.length
  ) {
    throw new ApiError('Select at least one valid work day.', 400);
  }
  if (
    typeof values.startTime !== 'string' ||
    typeof values.endTime !== 'string' ||
    !TIME_PATTERN.test(values.startTime) ||
    !TIME_PATTERN.test(values.endTime) ||
    values.startTime === values.endTime
  ) {
    throw new ApiError('Enter different, valid start and end times.', 400);
  }

  await connectToDatabase();
  const employee = await Employee.findOneAndUpdate(
    { _id: employeeId, isActive: true },
    {
      $set: {
        shiftSchedule: {
          days,
          startTime: values.startTime,
          endTime: values.endTime,
        },
      },
    },
    { new: true, runValidators: true }
  ).select('employeeNo firstname lastname shift shiftSchedule');
  if (!employee) throw new ApiError('Active employee not found.', 404);
  return NextResponse.json(employee);
});
