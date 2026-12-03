import { describe, expect, it } from 'vitest';
import {
  calculateMonthlyContribution,
  calculatePayroll,
  sumAttendanceRecords,
} from './payroll-calculations';

const defaultSettings = {
  ratePerDay: 800,
  hoursPerDay: 8,
  overtimeEnabled: true,
  overtimeMultiplier: 1.3,
  sssEnabled: true,
  sssRate: 0.045,
  thirteenthEnabled: true,
  thirteenthRate: 1 / 12,
};

describe('calculatePayroll', () => {
  it('sums all attendance records for each employee in the payroll period', () => {
    const totals = sumAttendanceRecords([
      { employeeId: 'employee-1', totalHours: 8, overtimeHours: 0, breakHours: 1 },
      { employeeId: 'employee-1', totalHours: 10, overtimeHours: 2, breakHours: 0 },
      { employeeId: 'employee-2', totalHours: 6, overtimeHours: 0, breakHours: 0 },
    ]);

    expect(totals.get('employee-1')).toEqual({ totalHours: 18, overtimeHours: 2, breakHours: 1 });
    expect(totals.get('employee-2')).toEqual({ totalHours: 6, overtimeHours: 0, breakHours: 0 });
  });

  it('calculates regular and overtime pay from all attendance hours without double counting', () => {
    expect(calculatePayroll({
      ...defaultSettings,
      totalHours: 10,
      overtimeHours: 2,
    })).toEqual({
      baseHoursPaid: 8,
      overtimeHours: 2,
      ratePerDay: 800,
      hourlyRate: 100,
      regularPay: 800,
      overtimePay: 260,
      pointsEarned: 0,
      pointValue: 0,
      pointPay: 0,
      taskPay: 0,
      piecePay: 0,
      commissionPay: 0,
      basicPay: 800,
      grossPay: 1060,
      sssDeduction: 47.7,
      thirteenthAccrual: 66.67,
      netPay: 1012.3,
    });
  });

  it('does not pay overtime hours when the overtime premium is disabled', () => {
    const result = calculatePayroll({
      ...defaultSettings,
      ratePerDay: 500,
      totalHours: 16.16,
      overtimeHours: 8.16,
      overtimeEnabled: false,
    });

    expect(result.baseHoursPaid).toBe(8);
    expect(result.hourlyRate).toBe(62.5);
    expect(result.regularPay).toBe(500);
    expect(result.overtimePay).toBe(0);
  });

  it('returns the daily rate used for the payroll calculation', () => {
    const result = calculatePayroll({
      ...defaultSettings,
      totalHours: 8,
      overtimeHours: 0,
    });

    expect(result.ratePerDay).toBe(800);
  });

  it('includes approved point earnings in gross pay and 13th-month accrual', () => {
    const result = calculatePayroll({
      ...defaultSettings,
      totalHours: 0,
      overtimeHours: 0,
      ratePerDay: 0,
      pointsEarned: 12,
      pointValue: 25,
    });

    expect(result.pointPay).toBe(300);
    expect(result.grossPay).toBe(300);
    expect(result.thirteenthAccrual).toBe(25);
    expect(result.netPay).toBe(286.5);
  });

  it('calculates direct hourly base pay using the configured overtime rule', () => {
    const result = calculatePayroll({
      ...defaultSettings,
      basePayMethod: 'hourly',
      hourlyRate: 100,
      totalHours: 10,
      overtimeHours: 2,
      overtimeEnabled: false,
    });

    expect(result.hourlyRate).toBe(100);
    expect(result.regularPay).toBe(800);
    expect(result.overtimePay).toBe(0);
    expect(result.grossPay).toBe(800);
  });

  it('includes approved task, piece-rate, and commission earnings in basic pay', () => {
    const result = calculatePayroll({
      ...defaultSettings,
      totalHours: 0,
      overtimeHours: 0,
      ratePerDay: 0,
      taskPay: 50,
      piecePay: 75,
      commissionPay: 125,
    });

    expect(result.taskPay).toBe(50);
    expect(result.piecePay).toBe(75);
    expect(result.commissionPay).toBe(125);
    expect(result.basicPay).toBe(250);
    expect(result.grossPay).toBe(250);
    expect(result.thirteenthAccrual).toBeCloseTo(250 / 12);
  });

  it('keeps 13th-month accrual separate from net pay and honors disabled deductions', () => {
    const result = calculatePayroll({
      ...defaultSettings,
      totalHours: 8,
      overtimeHours: 0,
      sssEnabled: false,
      thirteenthEnabled: false,
    });

    expect(result.sssDeduction).toBe(0);
    expect(result.thirteenthAccrual).toBe(0);
    expect(result.netPay).toBe(result.grossPay);
  });

  it('rejects invalid calculation rates', () => {
    expect(() => calculatePayroll({
      ...defaultSettings,
      totalHours: 8,
      overtimeHours: 0,
      hoursPerDay: 0,
    })).toThrow(RangeError);
    expect(() => calculatePayroll({
      ...defaultSettings,
      totalHours: 8,
      overtimeHours: 0,
      overtimeMultiplier: 0.5,
    })).toThrow(RangeError);
  });
});

describe('calculateMonthlyContribution', () => {
  it('applies a monthly minimum once and stops at the monthly maximum across runs', () => {
    const firstRun = calculateMonthlyContribution({
      currentBase: 1000,
      previousMonthlyBase: 0,
      employeeRate: 0.05,
      employerRate: 0.03,
      monthlyMinimumBase: 5000,
      monthlyMaximumBase: 6000,
    });
    expect(firstRun).toEqual({
      contributionBase: 1000,
      eligibleBase: 5000,
      employeeContribution: 250,
      employerContribution: 150,
    });

    const secondRun = calculateMonthlyContribution({
      currentBase: 2000,
      previousMonthlyBase: 1000,
      employeeRate: 0.05,
      employerRate: 0.03,
      monthlyMinimumBase: 5000,
      monthlyMaximumBase: 6000,
    });
    expect(secondRun.eligibleBase).toBe(0);

    const cappedRun = calculateMonthlyContribution({
      currentBase: 2000,
      previousMonthlyBase: 5000,
      employeeRate: 0.05,
      employerRate: 0.03,
      monthlyMinimumBase: 5000,
      monthlyMaximumBase: 6000,
    });
    expect(cappedRun.eligibleBase).toBe(1000);
  });
});
