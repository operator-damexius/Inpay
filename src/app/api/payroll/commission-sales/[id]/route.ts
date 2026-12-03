import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import CommissionSale from '@/models/CommissionSale';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { connectToDatabase } from '@/lib/mongoose';
import { getAuthenticatedUser, isSameOriginRequest } from '@/lib/admin-auth';

export const PATCH = withErrorHandler(async (
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) => {
  if (!isSameOriginRequest(request)) throw new ApiError('Invalid request origin.', 403);
  const user = await getAuthenticatedUser(request);
  if (!user) throw new ApiError('Admin sign-in required.', 401);
  if (user.role !== 'systemAdmin' && user.role !== 'payrollManager') {
    throw new ApiError('Payroll manager access is required.', 403);
  }
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError('Invalid sale.', 400);
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiError('Sale review is invalid.', 400);
  }
  const action = (body as Record<string, unknown>).action;
  if (action !== 'approve' && action !== 'void') {
    throw new ApiError('Choose whether to approve or void the sale.', 400);
  }

  await connectToDatabase();
  const sale = await CommissionSale.findOneAndUpdate(
    {
      _id: id,
      payrollRun: null,
      status: action === 'approve' ? 'Pending' : { $in: ['Pending', 'Approved'] },
    },
    { $set: { status: action === 'approve' ? 'Approved' : 'Voided' } },
    { new: true, runValidators: true }
  ).populate('employee', 'employeeNo firstname lastname');
  if (!sale) {
    throw new ApiError('Only sales that are not in payroll can be approved or voided.', 409);
  }
  return NextResponse.json(sale);
});
