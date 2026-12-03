import { NextResponse } from 'next/server';
import AttendanceRequest from '@/models/AttendanceRequest';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';

export const GET = withErrorHandler(async (request: Request) => {
  await connectToDatabase();
  const status = new URL(request.url).searchParams.get('status') ?? 'Pending';
  const filter = status === 'all'
    ? {}
    : status === 'Pending' || status === 'Approved' || status === 'Rejected'
      ? { status }
      : null;
  if (!filter) throw new ApiError('Choose a valid request status.', 400);

  const requests = await AttendanceRequest.find(filter)
    .populate('employee', 'employeeNo firstname lastname')
    .sort({ status: 1, submittedAt: -1 })
    .limit(200)
    .lean();
  return NextResponse.json(requests);
});
