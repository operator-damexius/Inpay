export const EMPLOYEE_PAY_METHODS = [
  'time',
  'hourly',
  'points',
  'task',
  'piece',
  'commission',
  'hybrid',
] as const;

export type EmployeePayMethod = typeof EMPLOYEE_PAY_METHODS[number];
export type EmployeeBasePayMethod = 'time' | 'hourly';

export const POINT_TASK_PAYMENT_TYPES = ['points', 'fixed', 'piece'] as const;
export type PointTaskPaymentType = typeof POINT_TASK_PAYMENT_TYPES[number];

export function isEmployeePayMethod(value: unknown): value is EmployeePayMethod {
  return typeof value === 'string' &&
    (EMPLOYEE_PAY_METHODS as readonly string[]).includes(value);
}

export function isPointTaskPaymentType(value: unknown): value is PointTaskPaymentType {
  return typeof value === 'string' &&
    (POINT_TASK_PAYMENT_TYPES as readonly string[]).includes(value);
}

export function getEmployeePayMethodLabel(payMethod: EmployeePayMethod) {
  switch (payMethod) {
    case 'time':
      return 'Daily rate (prorated)';
    case 'hourly':
      return 'Direct hourly';
    case 'points':
      return 'Output points';
    case 'task':
      return 'Fixed per task';
    case 'piece':
      return 'Piece-rate';
    case 'commission':
      return 'Commission';
    case 'hybrid':
      return 'Hybrid base + variable';
  }
}

export function getBasePayMethod(
  payMethod: EmployeePayMethod,
  hybridBasePayMethod: EmployeeBasePayMethod = 'time'
): EmployeeBasePayMethod | null {
  if (payMethod === 'hybrid') return hybridBasePayMethod;
  return payMethod === 'time' || payMethod === 'hourly' ? payMethod : null;
}

export function supportsTaskPayment(
  payMethod: EmployeePayMethod,
  paymentType: PointTaskPaymentType
) {
  if (payMethod === 'hybrid') return true;
  if (paymentType === 'points') return payMethod === 'points';
  if (paymentType === 'fixed') return payMethod === 'task';
  return payMethod === 'piece';
}

export function supportsAnyTaskPayment(payMethod: EmployeePayMethod) {
  return POINT_TASK_PAYMENT_TYPES.some((paymentType) =>
    supportsTaskPayment(payMethod, paymentType)
  );
}
