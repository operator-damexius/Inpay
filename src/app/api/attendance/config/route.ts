import { NextResponse } from 'next/server';
import AppSettings from '@/models/AppSettings';
import { connectToDatabase } from '@/lib/mongoose';
import { withErrorHandler } from '@/lib/api-handler';
import { normalizePayrollSettings } from '@/lib/payroll-settings';

export const GET = withErrorHandler(async () => {
  await connectToDatabase();
  const settings = await AppSettings.findOne({ key: 'global' });
  const payroll = normalizePayrollSettings(settings ?? {});
  return NextResponse.json({
    businessName: settings?.businessName || 'Inpay',
    standardHours: payroll.payrollHoursPerDay,
    unpaidBreakHours: payroll.payrollUnpaidBreakHours,
    timezone: settings?.timezone || 'Asia/Manila',
  });
});
