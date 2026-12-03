import { ApiError } from '@/lib/api-handler';
import {
  isEmployeePayMethod,
  type EmployeeBasePayMethod,
  type EmployeePayMethod,
} from '@/lib/pay-methods';

export interface EmployeePaySettings {
  payMethod: EmployeePayMethod;
  ratePerDay: number;
  hourlyRate: number;
  commissionRate: number;
  hybridBasePayMethod: EmployeeBasePayMethod;
}

function readNonNegativeRate(value: unknown, label: string) {
  const rate = value === undefined || value === null || value === '' ? 0 : Number(value);
  if (!Number.isFinite(rate) || rate < 0) {
    throw new ApiError(`${label} must be a non-negative number.`, 400);
  }
  return rate;
}

export function parseEmployeePaySettings(
  values: Record<string, unknown>,
  fallback?: Partial<EmployeePaySettings>
): EmployeePaySettings {
  const payMethod = values.payMethod === undefined
    ? fallback?.payMethod ?? 'time'
    : values.payMethod;
  if (!isEmployeePayMethod(payMethod)) {
    throw new ApiError('Choose a valid pay method.', 400);
  }

  const ratePerDay = readNonNegativeRate(values.ratePerDay ?? fallback?.ratePerDay, 'Daily rate');
  const hourlyRate = readNonNegativeRate(values.hourlyRate ?? fallback?.hourlyRate, 'Hourly rate');
  const commissionRate = readNonNegativeRate(
    values.commissionRate ?? fallback?.commissionRate,
    'Commission rate'
  );
  const hybridBasePayMethod = values.hybridBasePayMethod === undefined
    ? fallback?.hybridBasePayMethod ?? 'time'
    : values.hybridBasePayMethod;
  if (hybridBasePayMethod !== 'time' && hybridBasePayMethod !== 'hourly') {
    throw new ApiError('Choose a valid base pay method for Hybrid pay.', 400);
  }
  if (commissionRate > 100) {
    throw new ApiError('Commission rate cannot be greater than 100%.', 400);
  }
  if (
    (payMethod === 'time' || (payMethod === 'hybrid' && hybridBasePayMethod === 'time')) &&
    ratePerDay <= 0
  ) {
    throw new ApiError('Enter a positive daily rate.', 400);
  }
  if (
    (payMethod === 'hourly' || (payMethod === 'hybrid' && hybridBasePayMethod === 'hourly')) &&
    hourlyRate <= 0
  ) {
    throw new ApiError('Enter a positive hourly rate.', 400);
  }
  if (payMethod === 'commission' && commissionRate <= 0) {
    throw new ApiError('Enter a positive commission percentage.', 400);
  }

  return {
    payMethod,
    ratePerDay,
    hourlyRate,
    commissionRate,
    hybridBasePayMethod,
  };
}
