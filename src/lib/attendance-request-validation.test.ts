import { describe, expect, it } from 'vitest';
import { parseAttendanceRequestInput } from './attendance-request-validation';

describe('parseAttendanceRequestInput', () => {
  it('accepts a single-day leave request and normalizes its dates', () => {
    const result = parseAttendanceRequestInput({
      kind: 'leave',
      leaveStartDate: '2026-03-10',
      leaveEndDate: '2026-03-10',
      reason: 'Medical appointment',
    });

    expect(result).toEqual({
      kind: 'leave',
      leaveStartDate: new Date('2026-03-10T00:00:00.000Z'),
      leaveEndDate: new Date('2026-03-10T00:00:00.000Z'),
      reason: 'Medical appointment',
    });
  });

  it('rejects invalid date ranges and correction requests without a time', () => {
    expect(() => parseAttendanceRequestInput({
      kind: 'leave',
      leaveStartDate: '2026-02-29',
      leaveEndDate: '2026-03-01',
      reason: 'Out of town',
    })).toThrow('Enter a valid leave start date.');

    expect(() => parseAttendanceRequestInput({
      kind: 'leave',
      leaveStartDate: '2026-03-11',
      leaveEndDate: '2026-03-10',
      reason: 'Out of town',
    })).toThrow('Leave end date must be on or after the start date and within one year.');

    expect(() => parseAttendanceRequestInput({
      kind: 'correction',
      workDate: '2026-03-10',
      reason: 'Missed my time',
    })).toThrow('Enter the corrected time in, time out, or both.');
  });

  it('accepts a correction with only one valid changed time', () => {
    expect(parseAttendanceRequestInput({
      kind: 'correction',
      workDate: '2026-03-10',
      requestedTimeOut: '17:45',
      reason: 'Clock-out kiosk was offline',
    })).toEqual({
      kind: 'correction',
      workDate: new Date('2026-03-10T00:00:00.000Z'),
      requestedTimeOut: '17:45',
      reason: 'Clock-out kiosk was offline',
    });
  });
});
