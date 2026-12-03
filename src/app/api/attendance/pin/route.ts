import { NextResponse } from 'next/server';
import AttendancePin from '@/models/AttendancePin';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { isSameOriginRequest } from '@/lib/admin-auth';
import { verifyKioskCredentials } from '@/lib/attendance-auth';
import { hashAttendancePin } from '@/lib/attendance-pin';

const INVALID_CREDENTIALS = 'Employee ID or PIN is incorrect.';

export const PUT = withErrorHandler(async (request: Request) => {
  if (!isSameOriginRequest(request)) throw new ApiError('Invalid request origin.', 403);

  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null) {
    throw new ApiError('Enter your employee ID and PIN details.', 400);
  }
  const values = body as Record<string, unknown>;
  const employeeNo = typeof values.employeeNo === 'string' ? values.employeeNo.trim() : '';
  const currentPin = typeof values.currentPin === 'string' ? values.currentPin : '';
  const newPin = typeof values.newPin === 'string' ? values.newPin : '';
  if (!/^\d{4}$/.test(currentPin) || !/^\d{4}$/.test(newPin)) {
    throw new ApiError('PINs must be exactly 4 digits.', 400);
  }
  if (currentPin === newPin) {
    throw new ApiError('Choose a different PIN.', 400);
  }

  await connectToDatabase();
  const employee = await verifyKioskCredentials(employeeNo, currentPin);
  if (!employee) throw new ApiError(INVALID_CREDENTIALS, 401);

  const credential = await AttendancePin.findOne({ employee: employee._id });
  if (!credential) throw new ApiError(INVALID_CREDENTIALS, 401);

  const { salt, hash } = hashAttendancePin(newPin);
  credential.pinSalt = salt;
  credential.pinHash = hash;
  await credential.save();
  return NextResponse.json({ ok: true });
});
