import { NextResponse } from 'next/server';
import Employee from '@/models/Employee';
import { connectToDatabase } from '@/lib/mongoose';
import { withErrorHandler } from '@/lib/api-handler';

export const GET = withErrorHandler(async () => {
  await connectToDatabase();
  const employees = await Employee.find({ isActive: true })
    .select('employeeNo firstname lastname shift shiftSchedule')
    .sort({ employeeNo: 1 })
    .lean();
  return NextResponse.json(employees);
});
