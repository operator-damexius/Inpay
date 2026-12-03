export interface PayrollCalculationInput {
  totalHours: number;
  overtimeHours: number;
  ratePerDay: number;
  hourlyRate?: number;
  basePayMethod?: 'daily' | 'hourly';
  hoursPerDay: number;
  overtimeEnabled: boolean;
  overtimeMultiplier: number;
  sssEnabled: boolean;
  sssRate: number;
  thirteenthEnabled: boolean;
  thirteenthRate: number;
  pointsEarned?: number;
  pointValue?: number;
  taskPay?: number;
  piecePay?: number;
  commissionPay?: number;
}

export interface PayrollCalculation {
  baseHoursPaid: number;
  overtimeHours: number;
  ratePerDay: number;
  hourlyRate: number;
  regularPay: number;
  overtimePay: number;
  pointsEarned: number;
  pointValue: number;
  pointPay: number;
  taskPay: number;
  piecePay: number;
  commissionPay: number;
  basicPay: number;
  grossPay: number;
  sssDeduction: number;
  thirteenthAccrual: number;
  netPay: number;
}

export interface MonthlyContributionInput {
  currentBase: number;
  previousMonthlyBase: number;
  employeeRate: number;
  employerRate: number;
  monthlyMinimumBase: number;
  monthlyMaximumBase: number;
}

export interface MonthlyContribution {
  contributionBase: number;
  eligibleBase: number;
  employeeContribution: number;
  employerContribution: number;
}

export function sumAttendanceRecords(
  records: Array<{ employeeId: string; totalHours: number; overtimeHours: number; breakHours: number }>
) {
  const totalsByEmployee = new Map<string, { totalHours: number; overtimeHours: number; breakHours: number }>();
  for (const record of records) {
    const totals = totalsByEmployee.get(record.employeeId) ?? {
      totalHours: 0,
      overtimeHours: 0,
      breakHours: 0,
    };
    totals.totalHours += record.totalHours;
    totals.overtimeHours += record.overtimeHours;
    totals.breakHours += record.breakHours;
    totalsByEmployee.set(record.employeeId, totals);
  }
  return totalsByEmployee;
}

export function roundMoney(amount: number) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function calculateMonthlyContribution(input: MonthlyContributionInput): MonthlyContribution {
  const values = [
    input.currentBase,
    input.previousMonthlyBase,
    input.employeeRate,
    input.employerRate,
    input.monthlyMinimumBase,
    input.monthlyMaximumBase,
  ];
  if (
    values.some((value) => !Number.isFinite(value) || value < 0) ||
    input.employeeRate > 1 ||
    input.employerRate > 1 ||
    (input.monthlyMaximumBase > 0 && input.monthlyMinimumBase > input.monthlyMaximumBase)
  ) {
    throw new RangeError('Contribution calculation values are invalid.');
  }

  const contributionBase = roundMoney(input.currentBase);
  if (contributionBase === 0) {
    return {
      contributionBase,
      eligibleBase: 0,
      employeeContribution: 0,
      employerContribution: 0,
    };
  }

  const applyBounds = (base: number) => {
    if (base === 0) return 0;
    const minimumAdjusted = Math.max(base, input.monthlyMinimumBase);
    return input.monthlyMaximumBase > 0
      ? Math.min(minimumAdjusted, input.monthlyMaximumBase)
      : minimumAdjusted;
  };
  const eligibleBase = roundMoney(Math.max(
    0,
    applyBounds(input.previousMonthlyBase + contributionBase) -
      applyBounds(input.previousMonthlyBase)
  ));

  return {
    contributionBase,
    eligibleBase,
    employeeContribution: roundMoney(eligibleBase * input.employeeRate),
    employerContribution: roundMoney(eligibleBase * input.employerRate),
  };
}

export function calculatePayroll(input: PayrollCalculationInput): PayrollCalculation {
  const pointsEarned = input.pointsEarned ?? 0;
  const pointValue = input.pointValue ?? 0;
  const hourlyRateInput = input.hourlyRate ?? 0;
  const taskPayInput = input.taskPay ?? 0;
  const piecePayInput = input.piecePay ?? 0;
  const commissionPayInput = input.commissionPay ?? 0;
  const values = [
    input.totalHours,
    input.overtimeHours,
    input.ratePerDay,
    hourlyRateInput,
    input.hoursPerDay,
    input.overtimeMultiplier,
    input.sssRate,
    input.thirteenthRate,
    pointsEarned,
    pointValue,
    taskPayInput,
    piecePayInput,
    commissionPayInput,
  ];
  if (
    values.some((value) => !Number.isFinite(value) || value < 0) ||
    input.hoursPerDay === 0 ||
    input.overtimeMultiplier < 1 ||
    input.sssRate > 1 ||
    input.thirteenthRate > 1
  ) {
    throw new RangeError('Payroll calculation values are invalid.');
  }
  const basePayMethod = input.basePayMethod ?? 'daily';
  if (basePayMethod === 'hourly' && input.totalHours > 0 && hourlyRateInput <= 0) {
    throw new RangeError('A positive hourly rate is required for hourly payroll.');
  }

  const overtimeHours = Math.min(input.overtimeHours, input.totalHours);
  const baseHoursPaid = input.totalHours - overtimeHours;
  const hourlyRate = basePayMethod === 'hourly'
    ? hourlyRateInput
    : input.ratePerDay / input.hoursPerDay;
  const regularPay = roundMoney(baseHoursPaid * hourlyRate);
  const overtimePay = input.overtimeEnabled
    ? roundMoney(overtimeHours * hourlyRate * input.overtimeMultiplier)
    : 0;
  const pointPay = roundMoney(pointsEarned * pointValue);
  const taskPay = roundMoney(taskPayInput);
  const piecePay = roundMoney(piecePayInput);
  const commissionPay = roundMoney(commissionPayInput);
  const basicPay = roundMoney(regularPay + pointPay + taskPay + piecePay + commissionPay);
  const grossPay = roundMoney(basicPay + overtimePay);
  const sssDeduction = input.sssEnabled
    ? roundMoney(grossPay * input.sssRate)
    : 0;
  const thirteenthAccrual = input.thirteenthEnabled
    ? roundMoney(basicPay * input.thirteenthRate)
    : 0;

  return {
    baseHoursPaid,
    overtimeHours,
    ratePerDay: input.ratePerDay,
    hourlyRate,
    regularPay,
    overtimePay,
    pointsEarned,
    pointValue,
    pointPay,
    taskPay,
    piecePay,
    commissionPay,
    basicPay,
    grossPay,
    sssDeduction,
    thirteenthAccrual,
    netPay: roundMoney(grossPay - sssDeduction),
  };
}
