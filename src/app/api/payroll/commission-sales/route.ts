import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import CommissionSale from '@/models/CommissionSale';
import Employee from '@/models/Employee';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { connectToDatabase } from '@/lib/mongoose';
import { getAuthenticatedUser, isSameOriginRequest } from '@/lib/admin-auth';

async function requirePayrollAccess(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) throw new ApiError('Admin sign-in required.', 401);
  if (user.role !== 'systemAdmin' && user.role !== 'payrollManager') {
    throw new ApiError('Payroll manager access is required.', 403);
  }
}

export const GET = withErrorHandler(async (request: Request) => {
  await requirePayrollAccess(request);
  await connectToDatabase();
  const sales = await CommissionSale.find()
    .populate('employee', 'employeeNo firstname lastname')
    .sort({ saleDate: -1, createdAt: -1 })
    .limit(500)
    .lean();
  return NextResponse.json(sales);
});

export const POST = withErrorHandler(async (request: Request) => {
  if (!isSameOriginRequest(request)) throw new ApiError('Invalid request origin.', 403);
  await requirePayrollAccess(request);
  await connectToDatabase();
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiError('Sale details are invalid.', 400);
  }
  const values = body as Record<string, unknown>;
  const employeeId = typeof values.employeeId === 'string' ? values.employeeId : '';
  const saleDateValue = typeof values.saleDate === 'string' ? values.saleDate : '';
  const reference = typeof values.reference === 'string' ? values.reference.trim() : '';
  const netSalesAmount = Number(values.netSalesAmount);
  if (!mongoose.isValidObjectId(employeeId)) throw new ApiError('Choose a valid employee.', 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(saleDateValue)) {
    throw new ApiError('Choose a valid sale date.', 400);
  }
  const saleDate = new Date(`${saleDateValue}T00:00:00.000Z`);
  if (!Number.isFinite(saleDate.getTime()) || saleDate.toISOString().slice(0, 10) !== saleDateValue) {
    throw new ApiError('Choose a valid sale date.', 400);
  }
  if (!Number.isFinite(netSalesAmount) || netSalesAmount <= 0 || netSalesAmount > 100000000) {
    throw new ApiError('Net sales must be greater than zero and no more than 100,000,000.', 400);
  }
  if (reference.length > 100) throw new ApiError('Reference must be 100 characters or fewer.', 400);

  const employee = await Employee.findById(employeeId)
    .select('employeeNo payMethod commissionRate isActive');
  if (!employee || !employee.isActive) throw new ApiError('Choose an active employee.', 404);
  if (
    (employee.payMethod !== 'commission' && employee.payMethod !== 'hybrid') ||
    employee.commissionRate <= 0
  ) {
    throw new ApiError('Choose a Commission or Hybrid employee with a positive commission rate.', 400);
  }

  const sale = await CommissionSale.create({
    employee: employee._id,
    saleDate,
    reference,
    netSalesAmount,
    commissionRate: employee.commissionRate,
  });
  await sale.populate('employee', 'employeeNo firstname lastname');
  return NextResponse.json(sale, { status: 201 });
});
