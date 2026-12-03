import type { PayrollSettings } from './payroll-settings';

type AttendanceLike = {
  timeIn?: Date | string | null;
  timeOut?: Date | string | null;
  totalHours?: number;
  overtimeHours?: number;
  breakHours?: number;
};

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export function getAttendanceSummary(record: AttendanceLike, settings: PayrollSettings) {
  const standardHours = settings.payrollHoursPerDay;
  const timeIn = record.timeIn ? new Date(record.timeIn) : null;
  const timeOut = record.timeOut ? new Date(record.timeOut) : null;
  const complete = Boolean(timeIn && timeOut);
  const elapsedHours = complete
    ? round2((timeOut!.getTime() - timeIn!.getTime()) / 3_600_000)
    : null;
  const paidHours = Number(record.totalHours ?? 0);
  const overtimeHours = Number(record.overtimeHours ?? 0);

  return {
    standardHours,
    unpaidBreakHours: complete ? Number(record.breakHours ?? 0) : settings.payrollUnpaidBreakHours,
    elapsedHours,
    paidHours,
    overtimeHours,
    undertimeHours: complete ? round2(Math.max(0, standardHours - paidHours)) : null,
    complete,
  };
}
