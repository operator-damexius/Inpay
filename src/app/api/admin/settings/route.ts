import { NextResponse } from 'next/server';
import AppSettings from '@/models/AppSettings';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { getAdminSettingsUsername, isSameOriginRequest } from '@/lib/admin-auth';
import { normalizePayrollSettings, type PayrollSettings } from '@/lib/payroll-settings';
import { recordAuditEvent } from '@/lib/audit-log';

async function getSettings() {
  let settings = await AppSettings.findOne({ key: 'global' });
  if (!settings) settings = await AppSettings.create({ key: 'global' });
  const payrollSettings = normalizePayrollSettings(settings);
  let changed = false;
  for (const key of Object.keys(payrollSettings) as Array<keyof PayrollSettings>) {
    if (!settings.schema.path(key)) {
      throw new ApiError('Payroll settings schema is outdated. Restart the application and try again.', 503);
    }
    if (settings.get(key) !== payrollSettings[key]) {
      settings.set(key, payrollSettings[key]);
      changed = true;
    }
  }
  if (changed) await settings.save();
  return settings;
}

export const GET = withErrorHandler(async (request: Request) => {
  if (!(await getAdminSettingsUsername(request))) {
    return NextResponse.json({ error: 'Enter the Settings PIN to continue.' }, { status: 401 });
  }
  await connectToDatabase();
  return NextResponse.json(await getSettings());
});

export const PUT = withErrorHandler(async (request: Request) => {
  const username = await getAdminSettingsUsername(request);
  if (!username) {
    return NextResponse.json({ error: 'Enter the Settings PIN to continue.' }, { status: 401 });
  }
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const body = await request.json();
  const month = Number(body.fiscalYearStartMonth);
  const day = Number(body.fiscalYearStartDay);
  const validDate = new Date(Date.UTC(2000, month - 1, day));
  if (
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    validDate.getUTCMonth() !== month - 1 ||
    validDate.getUTCDate() !== day
  ) {
    throw new ApiError('Choose a valid fiscal year start month and day.', 400);
  }

  const payrollNumberFields = [
    ['payrollOvertimeMultiplier', 1, 10, 'Overtime multiplier'],
    ['payrollHoursPerDay', 0.1, 24, 'Hours per day'],
    ['payrollUnpaidBreakHours', 0, 4, 'Unpaid break duration'],
    ['payrollSssRate', 0, 1, 'SSS employee percentage'],
    ['payrollSssEmployerRate', 0, 1, 'SSS employer percentage'],
    ['payrollSssMonthlyMinimumBase', 0, 1000000000, 'SSS monthly minimum contribution base'],
    ['payrollSssMonthlyMaximumBase', 0, 1000000000, 'SSS monthly maximum contribution base'],
    ['payrollPhilHealthRate', 0, 1, 'PhilHealth employee percentage'],
    ['payrollPhilHealthEmployerRate', 0, 1, 'PhilHealth employer percentage'],
    ['payrollPhilHealthMonthlyMinimumBase', 0, 1000000000, 'PhilHealth monthly minimum contribution base'],
    ['payrollPhilHealthMonthlyMaximumBase', 0, 1000000000, 'PhilHealth monthly maximum contribution base'],
    ['payrollPagIbigRate', 0, 1, 'Pag-IBIG employee percentage'],
    ['payrollPagIbigEmployerRate', 0, 1, 'Pag-IBIG employer percentage'],
    ['payrollPagIbigMonthlyMinimumBase', 0, 1000000000, 'Pag-IBIG monthly minimum contribution base'],
    ['payrollPagIbigMonthlyMaximumBase', 0, 1000000000, 'Pag-IBIG monthly maximum contribution base'],
    ['payrollThirteenthRate', 0, 1, '13th-month accrual percentage'],
    ['payrollPointValue', 0, 1000000, 'Cash value per point'],
  ] as const;
  for (const [field, minimum, maximum, label] of payrollNumberFields) {
    const value = Number(body[field]);
    if (!Number.isFinite(value) || value < minimum || value > maximum) {
      throw new ApiError(`${label} must be between ${minimum} and ${maximum}.`, 400);
    }
  }
  const payrollBooleanFields = [
    'payrollOvertimeEnabled',
    'payrollSssEnabled',
    'payrollPhilHealthEnabled',
    'payrollPagIbigEnabled',
    'payrollThirteenthEnabled',
  ] as const;
  for (const field of payrollBooleanFields) {
    if (typeof body[field] !== 'boolean') {
      throw new ApiError(`Choose whether ${field.replace('payroll', '').replace('Enabled', '').toLowerCase()} is enabled.`, 400);
    }
  }

  const contributionBasisFields = [
    'payrollSssBasis',
    'payrollPhilHealthBasis',
    'payrollPagIbigBasis',
  ] as const;
  for (const field of contributionBasisFields) {
    if (body[field] !== 'grossPay' && body[field] !== 'basicPay') {
      throw new ApiError('Choose gross pay or basic pay as each contribution basis.', 400);
    }
  }
  for (const [minimumField, maximumField, label] of [
    ['payrollSssMonthlyMinimumBase', 'payrollSssMonthlyMaximumBase', 'SSS'],
    ['payrollPhilHealthMonthlyMinimumBase', 'payrollPhilHealthMonthlyMaximumBase', 'PhilHealth'],
    ['payrollPagIbigMonthlyMinimumBase', 'payrollPagIbigMonthlyMaximumBase', 'Pag-IBIG'],
  ] as const) {
    const minimum = Number(body[minimumField]);
    const maximum = Number(body[maximumField]);
    if (maximum > 0 && minimum > maximum) {
      throw new ApiError(`${label} monthly minimum base cannot exceed its maximum base.`, 400);
    }
  }

  const fields = ['businessName', 'businessAddress', 'businessPhone', 'businessEmail'] as const;
  for (const field of fields) {
    if (typeof body[field] !== 'string' || body[field].length > 250) {
      throw new ApiError(`Enter a valid ${field.replace('business', 'business ')}.`, 400);
    }
  }
  if (body.businessEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.businessEmail)) {
    throw new ApiError('Enter a valid business email address.', 400);
  }

  await connectToDatabase();
  const settings = await getSettings();
  settings.businessName = body.businessName.trim();
  settings.businessAddress = body.businessAddress.trim();
  settings.businessPhone = body.businessPhone.trim();
  settings.businessEmail = body.businessEmail.trim();
  settings.fiscalYearStartMonth = month;
  settings.fiscalYearStartDay = day;
  settings.payrollOvertimeEnabled = body.payrollOvertimeEnabled;
  settings.payrollOvertimeMultiplier = Number(body.payrollOvertimeMultiplier);
  settings.payrollHoursPerDay = Number(body.payrollHoursPerDay);
  settings.payrollUnpaidBreakHours = Number(body.payrollUnpaidBreakHours);
  settings.payrollSssEnabled = body.payrollSssEnabled;
  settings.payrollSssRate = Number(body.payrollSssRate);
  for (const [field] of payrollNumberFields) {
    if (field !== 'payrollSssRate' && field !== 'payrollOvertimeMultiplier' &&
      field !== 'payrollHoursPerDay' && field !== 'payrollUnpaidBreakHours' &&
      field !== 'payrollThirteenthRate') {
      settings.set(field, Number(body[field]));
    }
  }
  for (const field of payrollBooleanFields) {
    if (field !== 'payrollSssEnabled') settings.set(field, body[field]);
  }
  for (const field of contributionBasisFields) settings.set(field, body[field]);
  settings.payrollThirteenthEnabled = body.payrollThirteenthEnabled;
  settings.payrollThirteenthRate = Number(body.payrollThirteenthRate);
  await settings.save();
  await recordAuditEvent(
    { accountId: '', username, role: 'systemAdmin' },
    'UPDATE',
    'business and payroll settings'
  );
  return NextResponse.json(settings);
});
