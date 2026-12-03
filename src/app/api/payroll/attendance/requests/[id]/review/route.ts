import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import AttendanceRequest from '@/models/AttendanceRequest';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { getAuthenticatedUser, isSameOriginRequest } from '@/lib/admin-auth';

export const PATCH = withErrorHandler(async (
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) => {
  if (!isSameOriginRequest(request)) throw new ApiError('Invalid request origin.', 403);
  const user = await getAuthenticatedUser(request);
  if (!user) throw new ApiError('Admin login required.', 401);

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError('Select a valid request.', 400);
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiError('Review details are invalid.', 400);
  }
  const values = body as Record<string, unknown>;
  if (values.decision !== 'Approved' && values.decision !== 'Rejected') {
    throw new ApiError('Choose approve or reject.', 400);
  }
  const reviewNote = typeof values.reviewNote === 'string' ? values.reviewNote.trim() : '';
  if (reviewNote.length > 500) throw new ApiError('Review notes must be 500 characters or fewer.', 400);

  await connectToDatabase();
  const attendanceRequest = await AttendanceRequest.findOneAndUpdate(
    { _id: id, status: 'Pending' },
    {
      $set: {
        status: values.decision,
        reviewedAt: new Date(),
        reviewedBy: user.username,
        reviewNote,
      },
    },
    { new: true, runValidators: true }
  ).select('_id status reviewedAt reviewedBy reviewNote');
  if (!attendanceRequest) {
    const exists = await AttendanceRequest.exists({ _id: id });
    if (!exists) throw new ApiError('Attendance request not found.', 404);
    throw new ApiError('This request has already been reviewed.', 409);
  }

  return NextResponse.json({
    request: attendanceRequest,
    message: values.decision === 'Approved'
      ? 'Request approved. Attendance and payroll values were not changed.'
      : 'Request rejected. Attendance and payroll values were not changed.',
  });
});
