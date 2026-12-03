import { ApiError } from '@/lib/api-handler';

type CommissionSaleCandidate<Id> = {
  _id: Id;
  payrollRun?: unknown;
};

export async function claimCommissionSalesForRun<Id>(
  sales: readonly CommissionSaleCandidate<Id>[],
  claim: (ids: Id[]) => Promise<number>
): Promise<void> {
  const unlinkedSales = sales.filter((sale) => !sale.payrollRun);
  if (unlinkedSales.length === 0) return;

  const modifiedCount = await claim(unlinkedSales.map((sale) => sale._id));
  if (modifiedCount !== unlinkedSales.length) {
    throw new ApiError(
      'An approved commission sale changed or was assigned to another payroll run while computing. Refresh and retry.',
      409
    );
  }
}
