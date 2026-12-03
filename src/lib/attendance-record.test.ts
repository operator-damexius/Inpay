import { describe, expect, it } from 'vitest';
import { getAttendanceSummary } from './attendance-summary';
import { normalizePayrollSettings } from './payroll-settings';

const settings = normalizePayrollSettings({});

describe('getAttendanceSummary', () => {
  it('shows a 9-hour elapsed shift with a 1-hour break as 8 paid hours with no overtime', () => {
    const summary = getAttendanceSummary(
      {
        timeIn: new Date('2026-12-01T08:00:00Z'),
        timeOut: new Date('2026-12-01T17:00:00Z'),
        totalHours: 8,
        overtimeHours: 0,
        breakHours: 1,
      },
      settings
    );

    expect(summary.complete).toBe(true);
    expect(summary.elapsedHours).toBe(9);
    expect(summary.unpaidBreakHours).toBe(1);
    expect(summary.paidHours).toBe(8);
    expect(summary.overtimeHours).toBe(0);
    expect(summary.undertimeHours).toBe(0);
  });

  it('reports overtime when paid hours exceed standard hours', () => {
    const summary = getAttendanceSummary(
      {
        timeIn: new Date('2026-12-01T08:00:00Z'),
        timeOut: new Date('2026-12-01T18:00:00Z'),
        totalHours: 9,
        overtimeHours: 1,
        breakHours: 1,
      },
      settings
    );

    expect(summary.paidHours).toBe(9);
    expect(summary.overtimeHours).toBe(1);
    expect(summary.undertimeHours).toBe(0);
  });

  it('reports undertime and leaves elapsed time open until clock out', () => {
    const summary = getAttendanceSummary(
      {
        timeIn: new Date('2026-12-01T08:00:00Z'),
        timeOut: null,
        totalHours: 0,
        overtimeHours: 0,
      },
      settings
    );

    expect(summary.complete).toBe(false);
    expect(summary.elapsedHours).toBeNull();
    expect(summary.undertimeHours).toBeNull();
  });
});
