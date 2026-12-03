export interface PayrollSettings {
  payrollOvertimeEnabled: boolean;
  payrollOvertimeMultiplier: number;
  payrollHoursPerDay: number;
  payrollUnpaidBreakHours: number;
  payrollSssEnabled: boolean;
  payrollSssRate: number;
  payrollSssEmployerRate: number;
  payrollSssMonthlyMinimumBase: number;
  payrollSssMonthlyMaximumBase: number;
  payrollSssBasis: PayrollContributionBasis;
  payrollPhilHealthEnabled: boolean;
  payrollPhilHealthRate: number;
  payrollPhilHealthEmployerRate: number;
  payrollPhilHealthMonthlyMinimumBase: number;
  payrollPhilHealthMonthlyMaximumBase: number;
  payrollPhilHealthBasis: PayrollContributionBasis;
  payrollPagIbigEnabled: boolean;
  payrollPagIbigRate: number;
  payrollPagIbigEmployerRate: number;
  payrollPagIbigMonthlyMinimumBase: number;
  payrollPagIbigMonthlyMaximumBase: number;
  payrollPagIbigBasis: PayrollContributionBasis;
  payrollThirteenthEnabled: boolean;
  payrollThirteenthRate: number;
  payrollPointValue: number;
}

export type PayrollContributionBasis = 'grossPay' | 'basicPay';

export const DEFAULT_PAYROLL_SETTINGS: PayrollSettings = {
  payrollOvertimeEnabled: true,
  payrollOvertimeMultiplier: 1.3,
  payrollHoursPerDay: 8,
  payrollUnpaidBreakHours: 1,
  payrollSssEnabled: true,
  payrollSssRate: 0.045,
  payrollSssEmployerRate: 0,
  payrollSssMonthlyMinimumBase: 0,
  payrollSssMonthlyMaximumBase: 0,
  payrollSssBasis: 'grossPay',
  payrollPhilHealthEnabled: false,
  payrollPhilHealthRate: 0,
  payrollPhilHealthEmployerRate: 0,
  payrollPhilHealthMonthlyMinimumBase: 0,
  payrollPhilHealthMonthlyMaximumBase: 0,
  payrollPhilHealthBasis: 'grossPay',
  payrollPagIbigEnabled: false,
  payrollPagIbigRate: 0,
  payrollPagIbigEmployerRate: 0,
  payrollPagIbigMonthlyMinimumBase: 0,
  payrollPagIbigMonthlyMaximumBase: 0,
  payrollPagIbigBasis: 'grossPay',
  payrollThirteenthEnabled: true,
  payrollThirteenthRate: 1 / 12,
  payrollPointValue: 0,
};

function isNumberInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function contributionBasis(
  value: unknown,
  fallback: PayrollContributionBasis
): PayrollContributionBasis {
  return value === 'grossPay' || value === 'basicPay' ? value : fallback;
}

export function normalizePayrollSettings(settings: Partial<PayrollSettings>): PayrollSettings {
  const normalized: PayrollSettings = {
    payrollOvertimeEnabled: typeof settings.payrollOvertimeEnabled === 'boolean'
      ? settings.payrollOvertimeEnabled
      : DEFAULT_PAYROLL_SETTINGS.payrollOvertimeEnabled,
    payrollOvertimeMultiplier: isNumberInRange(settings.payrollOvertimeMultiplier, 1, 10)
      ? settings.payrollOvertimeMultiplier
      : DEFAULT_PAYROLL_SETTINGS.payrollOvertimeMultiplier,
    payrollHoursPerDay: isNumberInRange(settings.payrollHoursPerDay, 0.1, 24)
      ? settings.payrollHoursPerDay
      : DEFAULT_PAYROLL_SETTINGS.payrollHoursPerDay,
    payrollUnpaidBreakHours: isNumberInRange(settings.payrollUnpaidBreakHours, 0, 4)
      ? settings.payrollUnpaidBreakHours
      : DEFAULT_PAYROLL_SETTINGS.payrollUnpaidBreakHours,
    payrollSssEnabled: typeof settings.payrollSssEnabled === 'boolean'
      ? settings.payrollSssEnabled
      : DEFAULT_PAYROLL_SETTINGS.payrollSssEnabled,
    payrollSssRate: isNumberInRange(settings.payrollSssRate, 0, 1)
      ? settings.payrollSssRate
      : DEFAULT_PAYROLL_SETTINGS.payrollSssRate,
    payrollSssEmployerRate: isNumberInRange(settings.payrollSssEmployerRate, 0, 1)
      ? settings.payrollSssEmployerRate
      : DEFAULT_PAYROLL_SETTINGS.payrollSssEmployerRate,
    payrollSssMonthlyMinimumBase: isNumberInRange(settings.payrollSssMonthlyMinimumBase, 0, 1000000000)
      ? settings.payrollSssMonthlyMinimumBase
      : DEFAULT_PAYROLL_SETTINGS.payrollSssMonthlyMinimumBase,
    payrollSssMonthlyMaximumBase: isNumberInRange(settings.payrollSssMonthlyMaximumBase, 0, 1000000000)
      ? settings.payrollSssMonthlyMaximumBase
      : DEFAULT_PAYROLL_SETTINGS.payrollSssMonthlyMaximumBase,
    payrollSssBasis: contributionBasis(settings.payrollSssBasis, DEFAULT_PAYROLL_SETTINGS.payrollSssBasis),
    payrollPhilHealthEnabled: typeof settings.payrollPhilHealthEnabled === 'boolean'
      ? settings.payrollPhilHealthEnabled
      : DEFAULT_PAYROLL_SETTINGS.payrollPhilHealthEnabled,
    payrollPhilHealthRate: isNumberInRange(settings.payrollPhilHealthRate, 0, 1)
      ? settings.payrollPhilHealthRate
      : DEFAULT_PAYROLL_SETTINGS.payrollPhilHealthRate,
    payrollPhilHealthEmployerRate: isNumberInRange(settings.payrollPhilHealthEmployerRate, 0, 1)
      ? settings.payrollPhilHealthEmployerRate
      : DEFAULT_PAYROLL_SETTINGS.payrollPhilHealthEmployerRate,
    payrollPhilHealthMonthlyMinimumBase: isNumberInRange(settings.payrollPhilHealthMonthlyMinimumBase, 0, 1000000000)
      ? settings.payrollPhilHealthMonthlyMinimumBase
      : DEFAULT_PAYROLL_SETTINGS.payrollPhilHealthMonthlyMinimumBase,
    payrollPhilHealthMonthlyMaximumBase: isNumberInRange(settings.payrollPhilHealthMonthlyMaximumBase, 0, 1000000000)
      ? settings.payrollPhilHealthMonthlyMaximumBase
      : DEFAULT_PAYROLL_SETTINGS.payrollPhilHealthMonthlyMaximumBase,
    payrollPhilHealthBasis: contributionBasis(
      settings.payrollPhilHealthBasis,
      DEFAULT_PAYROLL_SETTINGS.payrollPhilHealthBasis
    ),
    payrollPagIbigEnabled: typeof settings.payrollPagIbigEnabled === 'boolean'
      ? settings.payrollPagIbigEnabled
      : DEFAULT_PAYROLL_SETTINGS.payrollPagIbigEnabled,
    payrollPagIbigRate: isNumberInRange(settings.payrollPagIbigRate, 0, 1)
      ? settings.payrollPagIbigRate
      : DEFAULT_PAYROLL_SETTINGS.payrollPagIbigRate,
    payrollPagIbigEmployerRate: isNumberInRange(settings.payrollPagIbigEmployerRate, 0, 1)
      ? settings.payrollPagIbigEmployerRate
      : DEFAULT_PAYROLL_SETTINGS.payrollPagIbigEmployerRate,
    payrollPagIbigMonthlyMinimumBase: isNumberInRange(settings.payrollPagIbigMonthlyMinimumBase, 0, 1000000000)
      ? settings.payrollPagIbigMonthlyMinimumBase
      : DEFAULT_PAYROLL_SETTINGS.payrollPagIbigMonthlyMinimumBase,
    payrollPagIbigMonthlyMaximumBase: isNumberInRange(settings.payrollPagIbigMonthlyMaximumBase, 0, 1000000000)
      ? settings.payrollPagIbigMonthlyMaximumBase
      : DEFAULT_PAYROLL_SETTINGS.payrollPagIbigMonthlyMaximumBase,
    payrollPagIbigBasis: contributionBasis(settings.payrollPagIbigBasis, DEFAULT_PAYROLL_SETTINGS.payrollPagIbigBasis),
    payrollThirteenthEnabled: typeof settings.payrollThirteenthEnabled === 'boolean'
      ? settings.payrollThirteenthEnabled
      : DEFAULT_PAYROLL_SETTINGS.payrollThirteenthEnabled,
    payrollThirteenthRate: isNumberInRange(settings.payrollThirteenthRate, 0, 1)
      ? settings.payrollThirteenthRate
      : DEFAULT_PAYROLL_SETTINGS.payrollThirteenthRate,
    payrollPointValue: isNumberInRange(settings.payrollPointValue, 0, 1000000)
      ? settings.payrollPointValue
      : DEFAULT_PAYROLL_SETTINGS.payrollPointValue,
  };

  for (const [minimumKey, maximumKey] of [
    ['payrollSssMonthlyMinimumBase', 'payrollSssMonthlyMaximumBase'],
    ['payrollPhilHealthMonthlyMinimumBase', 'payrollPhilHealthMonthlyMaximumBase'],
    ['payrollPagIbigMonthlyMinimumBase', 'payrollPagIbigMonthlyMaximumBase'],
  ] as const) {
    const maximum = normalized[maximumKey];
    if (maximum > 0 && normalized[minimumKey] > maximum) {
      normalized[minimumKey] = DEFAULT_PAYROLL_SETTINGS[minimumKey];
      normalized[maximumKey] = DEFAULT_PAYROLL_SETTINGS[maximumKey];
    }
  }

  return normalized;
}
