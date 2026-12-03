import { describe, expect, it } from 'vitest';
import { parseEmployeePaySettings } from './employee-pay-settings';

describe('parseEmployeePaySettings', () => {
  it('requires and retains the selected direct hourly rate', () => {
    expect(parseEmployeePaySettings({
      payMethod: 'hourly',
      hourlyRate: '125.50',
    })).toMatchObject({
      payMethod: 'hourly',
      hourlyRate: 125.5,
    });

    expect(() => parseEmployeePaySettings({
      payMethod: 'hourly',
      hourlyRate: 0,
    })).toThrow('Enter a positive hourly rate.');
  });

  it('validates commission percentages for commission employees', () => {
    expect(parseEmployeePaySettings({
      payMethod: 'commission',
      commissionRate: '7.5',
    }).commissionRate).toBe(7.5);

    expect(() => parseEmployeePaySettings({
      payMethod: 'commission',
      commissionRate: 101,
    })).toThrow('Commission rate cannot be greater than 100%.');
  });

  it('requires the selected hybrid base rate', () => {
    expect(parseEmployeePaySettings({
      payMethod: 'hybrid',
      hybridBasePayMethod: 'hourly',
      hourlyRate: 90,
      commissionRate: 4,
    })).toMatchObject({
      payMethod: 'hybrid',
      hybridBasePayMethod: 'hourly',
      hourlyRate: 90,
      commissionRate: 4,
    });

    expect(() => parseEmployeePaySettings({
      payMethod: 'hybrid',
      hybridBasePayMethod: 'hourly',
      hourlyRate: 0,
    })).toThrow('Enter a positive hourly rate.');
  });
});
