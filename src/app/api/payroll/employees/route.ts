import { NextResponse } from 'next/server';
import Employee from '@/models/Employee';
import AttendancePin from '@/models/AttendancePin';
import EmployeeAccount from '@/models/EmployeeAccount';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';

export const GET = withErrorHandler(async () => {
  await connectToDatabase();
  const employees = await Employee.find().sort({ employeeNo: 1 }).lean();
  const pinnedIds = new Set(
    (await AttendancePin.find().select('employee').lean()).map((credential) =>
      credential.employee.toString()
    )
  );
  return NextResponse.json(employees.map((employee) => ({
    ...employee,
    payMethod: employee.payMethod === 'points' ? 'points' : 'time',
    hasAttendancePin: pinnedIds.has(String(employee._id)),
  })));
});

export const POST = withErrorHandler(async (req: Request) => {
  await connectToDatabase();
  const body = await req.json();
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError('Employee request is invalid.', 400);
  }
  const employeeNo = typeof body?.employeeNo === 'string' ? body.employeeNo.trim() : '';
  const firstname = typeof body?.firstname === 'string' ? body.firstname.trim() : '';
  const lastname = typeof body?.lastname === 'string' ? body.lastname.trim() : '';
  const shift = typeof body?.shift === 'string' ? body.shift.trim() : '1st';
  const payMethod = body.payMethod === undefined ? 'time' : body.payMethod;
  const ratePerDay = payMethod === 'points' ? 0 : Number(body?.ratePerDay);
  if (!employeeNo || !firstname || !lastname || !shift) {
    throw new ApiError('Employee number, name, and shift are required.', 400);
  }
  if (payMethod !== 'time' && payMethod !== 'points') {
    throw new ApiError('Choose time-based or point-based pay.', 400);
  }
  if (!Number.isFinite(ratePerDay) || ratePerDay <= 0) {
    if (payMethod === 'time') throw new ApiError('Enter a positive daily rate.', 400);
  }
  if (await Employee.exists({ employeeNo })) {
    throw new ApiError('An employee with this number already exists.', 409);
  }

  const dateHired = body.dateHired ? new Date(body.dateHired) : null;
  if (dateHired && !Number.isFinite(dateHired.getTime())) {
    throw new ApiError('Enter a valid hire date.', 400);
  }

  const employee = await Employee.create({
    employeeNo,
    firstname,
    lastname,
    shift,
    payMethod,
    ratePerDay,
    dateHired,
    isActive: body.isActive !== false,
  });

  // Auto-create employee account with zero balance (opt-in feature)
  try {
    await EmployeeAccount.create({
      employee: employee._id,
      employeeNo: employee.employeeNo,
      firstname: employee.firstname,
      lastname: employee.lastname,
      balance: 0,
      isActive: true,
    });
  } catch (accountError) {
    // If account creation fails, log but don't block employee creation
    console.error('Failed to auto-create employee account:', accountError);
  }

  return NextResponse.json(employee, { status: 201 });
});
