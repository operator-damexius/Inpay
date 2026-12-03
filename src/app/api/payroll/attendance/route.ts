import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import Attendance from '@/models/Attendance';
import AppSettings from '@/models/AppSettings';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { getPayrollWorkDate } from '@/lib/payroll-attendance';
import { recordAttendance, type AttendanceAction } from '@/lib/attendance-record';

export const GET = withErrorHandler(async () => {
  await connectToDatabase();
  const settings = await AppSettings.findOne({ key: 'global' });
  const workDate = getPayrollWorkDate(new Date(), settings?.timezone || 'Asia/Manila');
  const records = await Attendance.find({
    $or: [
      { workDate },
      {
        timeIn: { $exists: true },
        $or: [{ timeOut: { $exists: false } }, { timeOut: null }],
      },
    ],
  })
    .populate('employee')
    .sort({ workDate: -1, createdAt: -1 })
    .limit(100)
    .lean();
  return NextResponse.json(records);
});

export const POST = withErrorHandler(async (req: Request) => {
  await connectToDatabase();
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    throw new ApiError('Attendance request is invalid.', 400);
  }
  if (!mongoose.isValidObjectId(body.employeeId)) {
    throw new ApiError('Choose a valid employee.', 400);
  }
  if (body.type !== 'time_in' && body.type !== 'time_out') {
    throw new ApiError('Choose either time in or time out.', 400);
  }

  const { record } = await recordAttendance(body.employeeId, body.type as AttendanceAction);
  return NextResponse.json({
    message: body.type === 'time_in' ? 'Time-in recorded' : 'Time-out recorded',
    record,
  });
});
