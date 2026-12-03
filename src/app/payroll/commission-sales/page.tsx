'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Check, Plus, RotateCcw, X } from 'lucide-react';
import { employeeDataSheetSchema, type EmployeeDataSheetRow } from '@/lib/data-sheet-types';

type Employee = EmployeeDataSheetRow;
type EmployeeSummary = Pick<Employee, '_id' | 'employeeNo' | 'firstname' | 'lastname'>;
type SaleStatus = 'Pending' | 'Approved' | 'Voided';
type CommissionSaleRow = {
  _id: string;
  employee: EmployeeSummary | null;
  saleDate: string;
  reference?: string;
  netSalesAmount: number;
  commissionRate: number;
  status: SaleStatus;
  payrollRun?: string | null;
};

function isEmployeeSummary(value: unknown): value is EmployeeSummary {
  if (typeof value !== 'object' || value === null) return false;
  return '_id' in value && typeof value._id === 'string' &&
    'employeeNo' in value && typeof value.employeeNo === 'string' &&
    'firstname' in value && typeof value.firstname === 'string' &&
    'lastname' in value && typeof value.lastname === 'string';
}

function isSale(value: unknown): value is CommissionSaleRow {
  if (typeof value !== 'object' || value === null) return false;
  const sale = value as Record<string, unknown>;
  return typeof sale._id === 'string' &&
    (sale.employee === null || isEmployeeSummary(sale.employee)) &&
    typeof sale.saleDate === 'string' &&
    typeof sale.netSalesAmount === 'number' &&
    typeof sale.commissionRate === 'number' &&
    ['Pending', 'Approved', 'Voided'].includes(String(sale.status)) &&
    (sale.reference === undefined || typeof sale.reference === 'string') &&
    (sale.payrollRun === undefined || sale.payrollRun === null || typeof sale.payrollRun === 'string');
}

async function responseError(response: Response, fallback: string) {
  const result: unknown = await response.json().catch(() => null);
  if (typeof result === 'object' && result !== null && 'error' in result && typeof result.error === 'string') {
    return result.error;
  }
  return fallback;
}

const today = () => new Date().toISOString().slice(0, 10);
const money = (amount: number) => `₱${amount.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function CommissionSalesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [sales, setSales] = useState<CommissionSaleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actingId, setActingId] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState({ employeeId: '', saleDate: today(), netSalesAmount: '', reference: '' });

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [employeeResponse, salesResponse] = await Promise.all([
        fetch('/api/payroll/employees', { cache: 'no-store' }),
        fetch('/api/payroll/commission-sales', { cache: 'no-store' }),
      ]);
      if (!employeeResponse.ok) throw new Error(await responseError(employeeResponse, 'Could not load employees.'));
      if (!salesResponse.ok) throw new Error(await responseError(salesResponse, 'Could not load sales.'));
      const employeeData: unknown = await employeeResponse.json();
      const salesData: unknown = await salesResponse.json();
      setEmployees(employeeDataSheetSchema.array().parse(employeeData));
      if (!Array.isArray(salesData) || !salesData.every(isSale)) {
        throw new Error('Sales data has an unexpected format.');
      }
      setSales(salesData);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load commission sales.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/payroll/employees', { cache: 'no-store' }),
      fetch('/api/payroll/commission-sales', { cache: 'no-store' }),
    ])
      .then(async ([employeeResponse, salesResponse]) => {
        if (!employeeResponse.ok) {
          throw new Error(await responseError(employeeResponse, 'Could not load employees.'));
        }
        if (!salesResponse.ok) {
          throw new Error(await responseError(salesResponse, 'Could not load sales.'));
        }
        const [employeeData, salesData]: [unknown, unknown] = await Promise.all([
          employeeResponse.json(),
          salesResponse.json(),
        ]);
        const parsedEmployees = employeeDataSheetSchema.array().parse(employeeData);
        if (!Array.isArray(salesData) || !salesData.every(isSale)) {
          throw new Error('Sales data has an unexpected format.');
        }
        return { parsedEmployees, salesData };
      })
      .then(({ parsedEmployees, salesData }) => {
        if (!active) return;
        setEmployees(parsedEmployees);
        setSales(salesData);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Could not load commission sales.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const eligibleEmployees = employees.filter((employee) =>
    employee.isActive &&
    (employee.payMethod === 'commission' || employee.payMethod === 'hybrid') &&
    (employee.commissionRate ?? 0) > 0
  );

  const addSale = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/payroll/commission-sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, netSalesAmount: Number(form.netSalesAmount) }),
      });
      if (!response.ok) throw new Error(await responseError(response, 'Could not record sale.'));
      const sale: unknown = await response.json();
      if (!isSale(sale)) throw new Error('The saved sale has an unexpected format.');
      setSales((current) => [sale, ...current]);
      setForm({ employeeId: '', saleDate: today(), netSalesAmount: '', reference: '' });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not record sale.');
    } finally {
      setSaving(false);
    }
  };

  const reviewSale = async (sale: CommissionSaleRow, action: 'approve' | 'void') => {
    setActingId(sale._id);
    setError('');
    try {
      const response = await fetch(`/api/payroll/commission-sales/${sale._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (!response.ok) throw new Error(await responseError(response, 'Could not update sale.'));
      const updated: unknown = await response.json();
      if (!isSale(updated)) throw new Error('The updated sale has an unexpected format.');
      setSales((current) => current.map((item) => item._id === updated._id ? updated : item));
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : 'Could not update sale.');
    } finally {
      setActingId('');
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-chalk">Commission sales</h1>
          <p className="mt-1 text-sm text-mist">Record net sales, verify them, and include approved sales in payroll.</p>
        </div>
        <button type="button" className="btn-ghost" onClick={() => void loadData()} disabled={loading}>
          <RotateCcw size={15} /> Refresh
        </button>
      </header>

      {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <section className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-xl">
        <h2 className="font-display text-lg font-semibold text-chalk">Record a sale</h2>
        {eligibleEmployees.length === 0 ? (
          <p className="mt-3 text-sm text-mist">Add an active Commission or Hybrid employee with a positive commission rate first.</p>
        ) : (
          <form onSubmit={addSale} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="label text-chalk" htmlFor="commission-employee">Employee</label>
              <select
                id="commission-employee"
                className="input"
                value={form.employeeId}
                onChange={(event) => setForm({ ...form, employeeId: event.target.value })}
                required
              >
                <option value="">Choose an employee</option>
                {eligibleEmployees.map((employee) => (
                  <option key={employee._id} value={employee._id}>
                    {employee.employeeNo} — {employee.firstname} {employee.lastname} ({employee.commissionRate}%)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label text-chalk" htmlFor="commission-sale-date">Sale date</label>
              <input
                id="commission-sale-date"
                className="input"
                type="date"
                value={form.saleDate}
                onChange={(event) => setForm({ ...form, saleDate: event.target.value })}
                required
              />
            </div>
            <div>
              <label className="label text-chalk" htmlFor="commission-net-sales">Net sales amount</label>
              <input
                id="commission-net-sales"
                className="input"
                type="number"
                min="0.01"
                max="100000000"
                step="0.01"
                value={form.netSalesAmount}
                onChange={(event) => setForm({ ...form, netSalesAmount: event.target.value })}
                required
              />
            </div>
            <div>
              <label className="label text-chalk" htmlFor="commission-reference">Reference (optional)</label>
              <input
                id="commission-reference"
                className="input"
                maxLength={100}
                value={form.reference}
                onChange={(event) => setForm({ ...form, reference: event.target.value })}
              />
            </div>
            <div className="md:col-span-2">
              <p className="mb-3 text-sm text-mist">The employee’s current commission rate is saved with each sale for consistent payroll calculations.</p>
              <button type="submit" className="btn-primary" disabled={saving}>
                <Plus size={16} /> {saving ? 'Recording…' : 'Record sale'}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-ink-800/90 shadow-xl">
        <div className="border-b border-white/10 px-6 py-4">
          <h2 className="font-display text-lg font-semibold text-chalk">Sales ledger</h2>
        </div>
        {loading ? (
          <p className="p-6 text-mist">Loading sales…</p>
        ) : sales.length === 0 ? (
          <p className="p-6 text-mist">No commission sales recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Employee</th>
                  <th>Reference</th>
                  <th className="text-right">Net sales</th>
                  <th className="text-right">Rate</th>
                  <th className="text-right">Commission</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((sale) => (
                  <tr key={sale._id}>
                    <td>{new Date(sale.saleDate).toLocaleDateString('en-PH')}</td>
                    <td>{sale.employee ? `${sale.employee.employeeNo} — ${sale.employee.firstname} ${sale.employee.lastname}` : 'Employee unavailable'}</td>
                    <td>{sale.reference || '—'}</td>
                    <td className="text-right">{money(sale.netSalesAmount)}</td>
                    <td className="text-right">{sale.commissionRate.toFixed(2)}%</td>
                    <td className="text-right">{money(sale.netSalesAmount * sale.commissionRate / 100)}</td>
                    <td>{sale.status}</td>
                    <td>
                      {sale.status === 'Pending' && !sale.payrollRun ? (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="btn-primary"
                            onClick={() => void reviewSale(sale, 'approve')}
                            disabled={actingId === sale._id}
                          >
                            <Check size={14} /> Approve
                          </button>
                          <button
                            type="button"
                            className="btn-ghost"
                            onClick={() => void reviewSale(sale, 'void')}
                            disabled={actingId === sale._id}
                          >
                            <X size={14} /> Void
                          </button>
                        </div>
                      ) : sale.status === 'Approved' && !sale.payrollRun ? (
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => void reviewSale(sale, 'void')}
                          disabled={actingId === sale._id}
                        >
                          <X size={14} /> Void
                        </button>
                      ) : sale.payrollRun ? (
                        <span className="text-xs text-mist">In payroll</span>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
