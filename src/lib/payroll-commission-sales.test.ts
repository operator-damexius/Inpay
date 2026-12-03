import { describe, expect, it, vi } from 'vitest';
import { claimCommissionSalesForRun } from './payroll-commission-sales';

describe('claimCommissionSalesForRun', () => {
  it('claims only sales that are not already linked to a payroll run', async () => {
    const claim = vi.fn(async (ids: string[]) => ids.length);

    await claimCommissionSalesForRun([
      { _id: 'already-linked', payrollRun: 'run-1' },
      { _id: 'unlinked', payrollRun: null },
    ], claim);

    expect(claim).toHaveBeenCalledWith(['unlinked']);
  });

  it('does not claim sales that already belong to this payroll run', async () => {
    const claim = vi.fn(async () => 0);

    await expect(claimCommissionSalesForRun([
      { _id: 'linked', payrollRun: 'run-1' },
    ], claim)).resolves.toBeUndefined();

    expect(claim).not.toHaveBeenCalled();
  });

  it('rejects a partial claim when a sale changed during computation', async () => {
    const claim = vi.fn(async () => 1);

    await expect(claimCommissionSalesForRun([
      { _id: 'sale-1', payrollRun: null },
      { _id: 'sale-2', payrollRun: null },
    ], claim)).rejects.toThrow('Refresh and retry.');
  });
});
