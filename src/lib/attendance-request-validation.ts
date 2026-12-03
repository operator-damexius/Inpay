export type AttendanceRequestInput =
  | {
      kind: 'leave';
      leaveStartDate: Date;
      leaveEndDate: Date;
      reason: string;
    }
  | {
      kind: 'correction';
      workDate: Date;
      requestedTimeIn?: string;
      requestedTimeOut?: string;
      reason: string;
    };

function parseDateOnly(value: unknown, field: string) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new RangeError(`Enter a valid ${field}.`);
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new RangeError(`Enter a valid ${field}.`);
  }
  return date;
}

function parseTime(value: unknown, field: string) {
  if (
    typeof value !== 'string' ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)
  ) {
    throw new RangeError(`Enter a valid ${field}.`);
  }
  return value;
}

export function parseAttendanceRequestInput(input: unknown): AttendanceRequestInput {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new RangeError('Request details are invalid.');
  }
  const values = input as Record<string, unknown>;
  const reason = typeof values.reason === 'string' ? values.reason.trim() : '';
  if (reason.length < 5 || reason.length > 500) {
    throw new RangeError('Explain the request in 5 to 500 characters.');
  }

  if (values.kind === 'leave') {
    const leaveStartDate = parseDateOnly(values.leaveStartDate, 'leave start date');
    const leaveEndDate = parseDateOnly(values.leaveEndDate, 'leave end date');
    const rangeDays = (leaveEndDate.getTime() - leaveStartDate.getTime()) / 86_400_000;
    if (rangeDays < 0 || rangeDays > 366) {
      throw new RangeError('Leave end date must be on or after the start date and within one year.');
    }
    return { kind: 'leave', leaveStartDate, leaveEndDate, reason };
  }

  if (values.kind === 'correction') {
    const workDate = parseDateOnly(values.workDate, 'work date');
    const requestedTimeIn = values.requestedTimeIn
      ? parseTime(values.requestedTimeIn, 'requested time in')
      : undefined;
    const requestedTimeOut = values.requestedTimeOut
      ? parseTime(values.requestedTimeOut, 'requested time out')
      : undefined;
    if (!requestedTimeIn && !requestedTimeOut) {
      throw new RangeError('Enter the corrected time in, time out, or both.');
    }
    return {
      kind: 'correction',
      workDate,
      ...(requestedTimeIn ? { requestedTimeIn } : {}),
      ...(requestedTimeOut ? { requestedTimeOut } : {}),
      reason,
    };
  }

  throw new RangeError('Choose leave or attendance correction.');
}
