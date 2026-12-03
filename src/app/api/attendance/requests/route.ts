import { NextResponse } from 'next/server';
import Attendance from '@/models/Attendance';
import AttendanceRequest from '@/models/AttendanceRequest';
import AppSettings from '@/models/AppSettings';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { isSameOriginRequest } from '@/lib/admin-auth';
import { verifyKioskCredentials } from '@/lib/attendance-auth';
import { getPayrollWorkDate } from '@/lib/payroll-attendance';
import { parseAttendanceRequestInput } from '@/lib/attendance-request-validation';

export const POST = withErrorHandler(async (request: Request) => {
  if (!isSameOriginRequest(request)) throw new ApiError('Invalid request origin.', 403);

  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiError('Enter your employee ID and PIN.', 400);
  }
  const values = body as Record<string, unknown>;
  const employeeNo = typeof values.employeeNo === 'string' ? values.employeeNo.trim() : '';
  const pin = typeof values.pin === 'string' ? values.pin : '';

  await connectToDatabase();
  const employee = await verifyKioskCredentials(employeeNo, pin);
  if (!employee) throw new ApiError('Employee ID or PIN is incorrect.', 401);

  if (values.intent === 'list') {
    const requests = await AttendanceRequest.find({ employee: employee._id })
      .sort({ submittedAt: -1 })
      .limit(50)
      .select('kind leaveStartDate leaveEndDate workDate requestedTimeIn requestedTimeOut reason status submittedAt reviewedAt reviewNote')
      .lean();
    return NextResponse.json(requests);
  }

  if (values.intent !== 'create') {
    throw new ApiError('Choose whether to submit or view your requests.', 400);
  }

  let requestData;
  try {
    requestData = parseAttendanceRequestInput(values);
  } catch (error) {
    throw new ApiError(error instanceof Error ? error.message : 'Request details are invalid.', 400);
  }

  if (requestData.kind === 'leave') {
    const overlappingRequest = await AttendanceRequest.exists({
      employee: employee._id,
      kind: 'leave',
      status: { $in: ['Pending', 'Approved'] },
      leaveStartDate: { $lte: requestData.leaveEndDate },
      leaveEndDate: { $gte: requestData.leaveStartDate },
    });
    if (overlappingRequest) {
      throw new ApiError('An open or approved leave request already covers those dates.', 409);
    }
  } else {
    const settings = await AppSettings.findOne({ key: 'global' }).select('timezone');
    const today = getPayrollWorkDate(new Date(), settings?.timezone || 'Asia/Manila');
    if (requestData.workDate > today) {
      throw new ApiError('Attendance corrections can only be requested for today or an earlier date.', 400);
    }
    const attendanceExists = await Attendance.exists({
      employee: employee._id,
      workDate: requestData.workDate,
    });
    if (!attendanceExists) {
      throw new ApiError('No attendance record exists for that date. Ask a manager for help.', 404);
    }
  }

  const attendanceRequest = await AttendanceRequest.create({
    employee: employee._id,
    ...requestData,
  });
  return NextResponse.json({
    _id: attendanceRequest._id,
    kind: attendanceRequest.kind,
    status: attendanceRequest.status,
    submittedAt: attendanceRequest.submittedAt,
  }, { status: 201 });
});
