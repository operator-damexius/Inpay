'use client';

import { useEffect, useState } from 'react';
import { FileDown, Printer } from 'lucide-react';
import { downloadDataSheetPdf } from '@/lib/datasheet-pdf';
import { useBusinessName } from '@/hooks/use-business-name';
import { getEmployeePayMethodLabel } from '@/lib/pay-methods';
import {
  payrollDataSheetSchema,
  payrollRunSchema,
  type PayrollDataSheetRow,
  type PayrollRunRow,
} from '@/lib/data-sheet-types';

type Detail = PayrollDataSheetRow;
type Run = PayrollRunRow;
type RegisterMetric = {
  label: string;
  value: string;
  note?: string;
  emphasized?: boolean;
};

function RegisterGroup({ title, metrics }: { title: string; metrics: RegisterMetric[] }) {
  return (
    <section className="rounded-md border border-gray-200 bg-white p-3">
      <h4 className="text-sm font-semibold text-gray-900">{title}</h4>
      <dl className="mt-2 space-y-2">
        {metrics.map((metric) => (
          <div key={metric.label} className="flex items-start justify-between gap-3 text-sm">
            <dt className="text-gray-700">{metric.label}</dt>
            <dd className={`text-right tabular-nums ${metric.emphasized ? 'font-semibold text-gray-900' : 'font-medium text-gray-800'}`}>
              {metric.value}
              {metric.note && <span className="mt-0.5 block text-xs font-normal text-gray-600">{metric.note}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const money = (value: number) => `PHP ${value.toFixed(2)}`;
const printMoney = (value: number) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(value);
const printDate = (value: string) =>
  new Date(value).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' });
const pointPay = (detail: Detail) => detail.pointPay ?? 0;
const taskPay = (detail: Detail) => detail.taskPay ?? 0;
const piecePay = (detail: Detail) => detail.piecePay ?? 0;
const commissionPay = (detail: Detail) => detail.commissionPay ?? 0;
const payMethodLabel = (detail: Detail) =>
  getEmployeePayMethodLabel(detail.payMethod ?? 'time');
const ratePerDayLabel = (detail: Detail) =>
  detail.ratePerDay === undefined ||
  !['time', 'hybrid'].includes(detail.payMethod ?? 'time') ||
  (detail.payMethod === 'hybrid' && detail.hybridBasePayMethod !== 'time')
    ? '—'
    : `₱${detail.ratePerDay.toFixed(2)}`;
const hourlyRateLabel = (detail: Detail) =>
  detail.hourlyRate === undefined ||
  !['hourly', 'hybrid'].includes(detail.payMethod ?? 'time') ||
  (detail.payMethod === 'hybrid' && detail.hybridBasePayMethod !== 'hourly')
    ? '—'
    : `₱${detail.hourlyRate.toFixed(2)}`;
const deductions = (detail: Detail) => detail.totalDeductions ??
  detail.sssDeduction +
  (detail.philHealthDeduction ?? 0) +
  (detail.pagIbigDeduction ?? 0);
const employerShares = (detail: Detail) =>
  (detail.sssEmployerContribution ?? 0) +
  (detail.philHealthEmployerContribution ?? 0) +
  (detail.pagIbigEmployerContribution ?? 0);

export default function ReportsPage() {
  const { businessName } = useBusinessName();
  const [runs, setRuns] = useState<Run[]>([]);
  const [details, setDetails] = useState<Detail[]>([]);
  const [selectedRun, setSelectedRun] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/payroll/payroll-runs', { cache: 'no-store' })
      .then(async (response) => {
        const data: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          const message = typeof data === 'object' && data !== null && 'error' in data &&
            typeof data.error === 'string' ? data.error : 'Could not load payroll runs.';
          throw new Error(message);
        }
        return payrollRunSchema.array().parse(data);
      })
      .then((data) => { if (active) setRuns(data); })
      .catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load payroll runs.');
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const requestedRun = new URLSearchParams(window.location.search).get('run');
    if (!requestedRun) return;
    // Keep the select in sync with the payroll run that linked to this report.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedRun(requestedRun);
    setError('');
    setLoading(true);
    fetch(`/api/payroll/payroll-details?run=${encodeURIComponent(requestedRun)}`)
      .then(async (response) => {
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = typeof result === 'object' && result !== null && 'error' in result &&
          typeof result.error === 'string' ? result.error : 'Could not load payslips.';
        throw new Error(message);
      }
      return payrollDataSheetSchema.array().parse(result);
      })
      .then(setDetails)
      .catch((loadError: Error) => setError(loadError.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    document.body.classList.add('payroll-report-print');
    return () => document.body.classList.remove('payroll-report-print');
  }, []);

  const loadDetails = async () => {
    if (!selectedRun) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/payroll/payroll-details?run=${encodeURIComponent(selectedRun)}`);
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = typeof result === 'object' && result !== null && 'error' in result &&
          typeof result.error === 'string' ? result.error : 'Could not load payslips.';
        throw new Error(message);
      }
      setDetails(payrollDataSheetSchema.array().parse(result));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load payslips.');
    } finally {
      setLoading(false);
    }
  };

  const print = () => window.print();
  const downloadReport = () => {
    const run = runs.find((candidate) => candidate._id === selectedRun);
    downloadDataSheetPdf<Detail>({
      title: 'Payroll data sheet',
      subtitle: run
        ? `${new Date(run.periodStart).toLocaleDateString('en-PH')} – ${new Date(run.periodEnd).toLocaleDateString('en-PH')}`
        : 'Payroll report and payslips',
      filename: `inpay-payroll-${selectedRun || 'report'}.pdf`,
      columns: [
        { header: 'Employee', value: (detail) => detail.employee
          ? `${detail.employee.employeeNo} — ${detail.employee.firstname} ${detail.employee.lastname}`
          : 'Employee unavailable' },
        { header: 'Pay method', value: payMethodLabel },
        { header: 'Base hrs', value: (detail) => (detail.baseHoursPaid ?? 0).toFixed(2) },
        { header: 'OT hrs', value: (detail) => (detail.overtimeHours ?? 0).toFixed(2) },
        { header: 'Rate/day', value: ratePerDayLabel },
        { header: 'Hourly rate', value: hourlyRateLabel },
        { header: 'Regular pay', value: (detail) => money(detail.regularPay) },
        { header: 'Overtime pay', value: (detail) => money(detail.overtimePay) },
        { header: 'Points', value: (detail) => (detail.pointsEarned ?? 0).toFixed(2) },
        { header: 'Point pay', value: (detail) => money(pointPay(detail)) },
        { header: 'Task pay', value: (detail) => money(taskPay(detail)) },
        { header: 'Piece pay', value: (detail) => money(piecePay(detail)) },
        { header: 'Commission', value: (detail) => money(commissionPay(detail)) },
        { header: 'Gross', value: (detail) => money(detail.grossPay) },
        { header: 'SSS', value: (detail) => money(detail.sssDeduction) },
        { header: 'PhilHealth', value: (detail) => money(detail.philHealthDeduction ?? 0) },
        { header: 'Pag-IBIG', value: (detail) => money(detail.pagIbigDeduction ?? 0) },
        { header: 'Deductions', value: (detail) => money(deductions(detail)) },
        { header: 'Employer shares', value: (detail) => money(employerShares(detail)) },
        { header: '13th accrual', value: (detail) => money(detail.thirteenth) },
        { header: 'Net pay', value: (detail) => money(detail.netPay) },
      ],
      rows: details,
    });
  };

  const sum = (getValue: (detail: Detail) => number) =>
    details.reduce((total, detail) => total + getValue(detail), 0);
  const activeRun = runs.find((run) => run._id === selectedRun);
  const periodLabel = activeRun
    ? `${printDate(activeRun.periodStart)} – ${printDate(activeRun.periodEnd)}`
    : 'Payroll period unavailable';
  const statusLabel = activeRun?.status === 'Review'
    ? 'Review copy · pending approval'
    : activeRun?.status === 'Closed'
      ? 'Approved and locked'
      : activeRun?.status === 'Paid'
        ? 'Paid'
        : 'Open · not yet computed';
  const companyLabel = businessName?.trim() || 'Inpay';

  return (
    <>
    <div className="space-y-6 print:hidden">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold text-chalk">Reports &amp; Payslips</h1>
        <p className="max-w-3xl text-sm leading-6 text-mist">
          Review regular and overtime pay, contributions, deductions, and take-home pay for a payroll run.
        </p>
      </header>

      {error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {error}
        </p>
      )}

      <section aria-label="Report controls" className="rounded-lg border border-gray-200 bg-white p-4 shadow sm:p-6">
        <form
          onSubmit={(e) => { e.preventDefault(); loadDetails(); }}
          className="grid gap-4 sm:grid-cols-[minmax(16rem,1fr)_auto] sm:items-end"
        >
          <div className="min-w-0">
            <label className="label" htmlFor="payroll-run-select">Select payroll run</label>
            <select
              id="payroll-run-select"
              className="input"
              value={selectedRun}
              onChange={(e) => setSelectedRun(e.target.value)}
            >
              <option value="">Choose a run</option>
              {runs.map((r) => (
                <option key={r._id} value={r._id}>
                  {new Date(r.periodStart).toLocaleDateString()} — {new Date(r.periodEnd).toLocaleDateString()} ({r.status})
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2 sm:justify-end">
            <button type="submit" className="btn-primary min-h-11 justify-center" disabled={!selectedRun || loading}>
              {loading ? 'Loading…' : 'View report'}
            </button>
            <button
              type="button"
              className="btn-ghost min-h-11 justify-center border-gray-300 bg-white text-gray-800 hover:bg-gray-100 focus:ring-gray-500 focus:ring-offset-2 focus:ring-offset-white"
              onClick={downloadReport}
              disabled={!details.length}
            >
              <FileDown size={18} /> Download PDF
            </button>
            <button
              type="button"
              className="btn-ghost min-h-11 justify-center border-gray-300 bg-white text-gray-800 hover:bg-gray-100 focus:ring-gray-500 focus:ring-offset-2 focus:ring-offset-white"
              onClick={print}
              disabled={!details.length}
            >
              <Printer size={18} /> Print
            </button>
          </div>
        </form>
      </section>

      {loading ? (
        <p role="status" className="rounded-lg border border-gray-200 bg-white px-4 py-10 text-center text-gray-700">
          Loading payroll report…
        </p>
      ) : details.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white px-4 py-8 text-center shadow-sm">
          <h2 className="font-semibold text-gray-900">No payslips to show</h2>
          <p className="mt-1 text-sm text-gray-700">
            Choose a payroll run above. If there are no runs yet, compute payroll first.
          </p>
        </div>
      ) : (
        <section aria-labelledby="payroll-breakdown-heading" className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-col gap-1 border-b border-gray-200 px-4 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-5">
            <div>
              <h2 id="payroll-breakdown-heading" className="text-lg font-semibold text-gray-900">Payroll breakdown</h2>
              <p className="mt-1 text-sm text-gray-700">
                Gross includes regular, overtime, and approved point, task, piece-rate, and commission earnings. Employer shares and 13th-month accrual are separate from net pay.
              </p>
            </div>
            <p className="shrink-0 text-sm font-medium text-gray-700">Amounts in Philippine pesos (₱)</p>
          </div>
          <div className="grid gap-3 p-4 sm:grid-cols-2 print:hidden">
            {details.map((d) => (
              <article key={d._id} className="rounded-lg border border-gray-200 bg-white p-4">
                <header className="flex items-start justify-between gap-3 border-b border-gray-200 pb-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-gray-900">
                      {d.employee
                        ? `${d.employee.firstname} ${d.employee.lastname}`
                        : 'Employee record unavailable'}
                    </h3>
                    {d.employee && <p className="mt-0.5 text-sm text-gray-700">{d.employee.employeeNo}</p>}
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800">
                    {payMethodLabel(d)}
                  </span>
                </header>

                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                  <div>
                    <dt className="text-xs font-medium text-gray-700">Rate per day</dt>
                    <dd className="mt-0.5 font-medium text-gray-900">
                      {ratePerDayLabel(d)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-gray-700">Regular pay</dt>
                    <dd className="mt-0.5 font-semibold text-gray-900">₱{d.regularPay.toFixed(2)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-gray-700">Gross pay</dt>
                    <dd className="mt-0.5 font-medium text-gray-900">₱{d.grossPay.toFixed(2)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-gray-700">Total deductions</dt>
                    <dd className="mt-0.5 font-medium text-gray-900">₱{deductions(d).toFixed(2)}</dd>
                  </div>
                </dl>

                <div className="mt-4 flex items-center justify-between gap-3 rounded-md bg-emerald-50 px-3 py-2.5">
                  <span className="text-sm font-semibold text-emerald-950">Net pay</span>
                  <span className="text-lg font-bold tabular-nums text-emerald-950">₱{d.netPay.toFixed(2)}</span>
                </div>

                <details className="mt-3 border-t border-gray-200 pt-3">
                  <summary className="cursor-pointer rounded-sm text-sm font-medium text-Inpay-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-Inpay-700">
                    Full pay breakdown
                  </summary>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                    <div><dt className="text-gray-700">Base pay hours</dt><dd className="font-medium text-gray-900">{d.baseHoursPaid?.toFixed(2) ?? '—'}</dd></div>
                    <div><dt className="text-gray-700">Overtime hours</dt><dd className="font-medium text-gray-900">{d.overtimeHours?.toFixed(2) ?? '—'}</dd></div>
                    <div><dt className="text-gray-700">Break hours</dt><dd className="font-medium text-gray-900">{d.breakHours?.toFixed(2) ?? '—'}</dd></div>
                    <div><dt className="text-gray-700">Hourly rate</dt><dd className="font-medium text-gray-900">{hourlyRateLabel(d)}</dd></div>
                    <div><dt className="text-gray-700">Overtime pay</dt><dd className="font-medium text-gray-900">₱{d.overtimePay.toFixed(2)}</dd></div>
                    <div><dt className="text-gray-700">Overtime multiplier</dt><dd className="font-medium text-gray-900">{d.overtimeMultiplier === undefined ? '—' : `×${d.overtimeMultiplier.toFixed(2)}`}</dd></div>
                    <div><dt className="text-gray-700">Point pay</dt><dd className="font-medium text-gray-900">₱{pointPay(d).toFixed(2)}</dd></div>
                    <div><dt className="text-gray-700">Points earned</dt><dd className="font-medium text-gray-900">{(d.pointsEarned ?? 0).toFixed(2)}</dd></div>
                    <div><dt className="text-gray-700">Task pay</dt><dd className="font-medium text-gray-900">₱{taskPay(d).toFixed(2)}</dd></div>
                    <div><dt className="text-gray-700">Piece-rate pay</dt><dd className="font-medium text-gray-900">₱{piecePay(d).toFixed(2)}{(d.pieceUnits ?? 0) > 0 ? ` (${d.pieceUnits?.toFixed(2)} units)` : ''}</dd></div>
                    <div><dt className="text-gray-700">Commission</dt><dd className="font-medium text-gray-900">₱{commissionPay(d).toFixed(2)}{(d.commissionableSales ?? 0) > 0 ? ` (${d.commissionRate?.toFixed(2)}% of ₱${d.commissionableSales?.toFixed(2)})` : ''}</dd></div>
                    <div><dt className="text-gray-700">SSS</dt><dd className="font-medium text-gray-900">₱{d.sssDeduction.toFixed(2)}{d.sssRate === undefined ? '' : ` (${(d.sssRate * 100).toFixed(2)}%)`}</dd></div>
                    <div><dt className="text-gray-700">PhilHealth</dt><dd className="font-medium text-gray-900">₱{(d.philHealthDeduction ?? 0).toFixed(2)}</dd></div>
                    <div><dt className="text-gray-700">Pag-IBIG</dt><dd className="font-medium text-gray-900">₱{(d.pagIbigDeduction ?? 0).toFixed(2)}</dd></div>
                    <div><dt className="text-gray-700">Employer shares</dt><dd className="font-medium text-gray-900">₱{employerShares(d).toFixed(2)}</dd></div>
                    <div><dt className="text-gray-700">13th-month accrual</dt><dd className="font-medium text-gray-900">₱{d.thirteenth.toFixed(2)}{d.thirteenthRate === undefined ? '' : ` (${(d.thirteenthRate * 100).toFixed(2)}%)`}</dd></div>
                  </dl>
                </details>
              </article>
            ))}

            <article className="rounded-lg border border-gray-300 bg-slate-50 p-4 sm:col-span-2">
              <h3 className="font-semibold text-gray-900">Grand total</h3>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                <div><dt className="text-xs font-medium text-gray-700">Regular pay</dt><dd className="mt-0.5 font-semibold text-gray-900">₱{sum((detail) => detail.regularPay).toFixed(2)}</dd></div>
                <div><dt className="text-xs font-medium text-gray-700">Gross pay</dt><dd className="mt-0.5 font-semibold text-gray-900">₱{sum((detail) => detail.grossPay).toFixed(2)}</dd></div>
                <div><dt className="text-xs font-medium text-gray-700">Total deductions</dt><dd className="mt-0.5 font-semibold text-gray-900">₱{sum(deductions).toFixed(2)}</dd></div>
                <div><dt className="text-xs font-medium text-gray-700">Employer shares</dt><dd className="mt-0.5 font-semibold text-gray-900">₱{sum(employerShares).toFixed(2)}</dd></div>
                <div><dt className="text-xs font-medium text-gray-700">13th-month accrual</dt><dd className="mt-0.5 font-semibold text-gray-900">₱{sum((detail) => detail.thirteenth).toFixed(2)}</dd></div>
                <div className="rounded-md bg-emerald-100 px-3 py-2">
                  <dt className="text-xs font-semibold text-emerald-950">Net pay</dt>
                  <dd className="mt-0.5 font-bold tabular-nums text-emerald-950">₱{sum((detail) => detail.netPay).toFixed(2)}</dd>
                </div>
              </dl>
              <details className="mt-3 border-t border-gray-300 pt-3">
                <summary className="cursor-pointer rounded-sm text-sm font-medium text-Inpay-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-Inpay-700">
                  Hours and contribution totals
                </summary>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
                  <div><dt className="text-gray-700">Base pay hours</dt><dd className="font-medium text-gray-900">{sum((detail) => detail.baseHoursPaid ?? 0).toFixed(2)}</dd></div>
                  <div><dt className="text-gray-700">Overtime hours</dt><dd className="font-medium text-gray-900">{sum((detail) => detail.overtimeHours ?? 0).toFixed(2)}</dd></div>
                  <div><dt className="text-gray-700">Break hours</dt><dd className="font-medium text-gray-900">{sum((detail) => detail.breakHours ?? 0).toFixed(2)}</dd></div>
                  <div><dt className="text-gray-700">Overtime pay</dt><dd className="font-medium text-gray-900">₱{sum((detail) => detail.overtimePay).toFixed(2)}</dd></div>
                  <div><dt className="text-gray-700">Point pay</dt><dd className="font-medium text-gray-900">₱{sum(pointPay).toFixed(2)}</dd></div>
                  <div><dt className="text-gray-700">Task pay</dt><dd className="font-medium text-gray-900">₱{sum(taskPay).toFixed(2)}</dd></div>
                  <div><dt className="text-gray-700">Piece-rate pay</dt><dd className="font-medium text-gray-900">₱{sum(piecePay).toFixed(2)}</dd></div>
                  <div><dt className="text-gray-700">Commission</dt><dd className="font-medium text-gray-900">₱{sum(commissionPay).toFixed(2)}</dd></div>
                  <div><dt className="text-gray-700">SSS</dt><dd className="font-medium text-gray-900">₱{sum((detail) => detail.sssDeduction).toFixed(2)}</dd></div>
                  <div><dt className="text-gray-700">PhilHealth</dt><dd className="font-medium text-gray-900">₱{sum((detail) => detail.philHealthDeduction ?? 0).toFixed(2)}</dd></div>
                  <div><dt className="text-gray-700">Pag-IBIG</dt><dd className="font-medium text-gray-900">₱{sum((detail) => detail.pagIbigDeduction ?? 0).toFixed(2)}</dd></div>
                </dl>
              </details>
            </article>
          </div>

          <details className="mx-4 mb-4 overflow-hidden rounded-lg border border-gray-200 bg-white">
            <summary className="cursor-pointer px-4 py-4 text-left marker:text-Inpay-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-Inpay-700 sm:px-5">
              <span className="font-semibold text-gray-900">Detailed payroll register</span>
              <span className="mt-1 block pl-5 text-sm font-normal text-gray-700">
                Compare full pay details for {details.length} employees.
              </span>
            </summary>
            <div className="space-y-3 border-t border-gray-200 bg-slate-50 p-3 sm:p-4">
              {details.map((d) => (
                <article key={d._id} className="overflow-hidden rounded-lg border border-gray-200 bg-white">
                  <header className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-gray-900">
                        {d.employee
                          ? `${d.employee.firstname} ${d.employee.lastname}`
                          : 'Employee record unavailable'}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-700">
                        {d.employee && <span>{d.employee.employeeNo}</span>}
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800">
                          {payMethodLabel(d)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-4 rounded-md bg-emerald-50 px-3 py-2 sm:min-w-48">
                      <span className="text-sm font-semibold text-emerald-950">Net pay</span>
                      <span className="text-lg font-bold tabular-nums text-emerald-950">₱{d.netPay.toFixed(2)}</span>
                    </div>
                  </header>

                  <div className="grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-4 sm:p-4">
                    <RegisterGroup
                      title="Work and rates"
                      metrics={[
                        { label: 'Base pay hours', value: d.baseHoursPaid?.toFixed(2) ?? '—' },
                        { label: 'Overtime hours', value: d.overtimeHours?.toFixed(2) ?? '—' },
                        { label: 'Break hours', value: d.breakHours?.toFixed(2) ?? '—' },
                        { label: 'Rate per day', value: ratePerDayLabel(d) },
                        { label: 'Hourly rate', value: hourlyRateLabel(d) },
                      ]}
                    />
                    <RegisterGroup
                      title="Earnings"
                      metrics={[
                        { label: 'Regular pay', value: `₱${d.regularPay.toFixed(2)}` },
                        { label: 'Overtime pay', value: `₱${d.overtimePay.toFixed(2)}`, note: d.overtimeMultiplier === undefined ? undefined : `×${d.overtimeMultiplier.toFixed(2)}` },
                        { label: 'Point pay', value: `₱${pointPay(d).toFixed(2)}`, note: (d.pointsEarned ?? 0) > 0 ? `${d.pointsEarned?.toFixed(2)} pts` : undefined },
                        { label: 'Task pay', value: `₱${taskPay(d).toFixed(2)}`, note: (d.taskCount ?? 0) > 0 ? `${d.taskCount} approved task${d.taskCount === 1 ? '' : 's'}` : undefined },
                        { label: 'Piece-rate pay', value: `₱${piecePay(d).toFixed(2)}`, note: (d.pieceUnits ?? 0) > 0 ? `${d.pieceUnits?.toFixed(2)} units` : undefined },
                        { label: 'Commission', value: `₱${commissionPay(d).toFixed(2)}`, note: (d.commissionableSales ?? 0) > 0 ? `${d.commissionRate?.toFixed(2)}% of ₱${d.commissionableSales?.toFixed(2)}` : undefined },
                        { label: 'Gross pay', value: `₱${d.grossPay.toFixed(2)}`, emphasized: true },
                      ]}
                    />
                    <RegisterGroup
                      title="Deductions"
                      metrics={[
                        { label: 'SSS', value: `₱${d.sssDeduction.toFixed(2)}`, note: d.sssRate === undefined ? undefined : `${(d.sssRate * 100).toFixed(2)}%` },
                        { label: 'PhilHealth', value: `₱${(d.philHealthDeduction ?? 0).toFixed(2)}` },
                        { label: 'Pag-IBIG', value: `₱${(d.pagIbigDeduction ?? 0).toFixed(2)}` },
                        { label: 'Total deductions', value: `₱${deductions(d).toFixed(2)}`, emphasized: true },
                      ]}
                    />
                    <RegisterGroup
                      title="Employer costs"
                      metrics={[
                        { label: 'Employer shares', value: `₱${employerShares(d).toFixed(2)}` },
                        { label: '13th-month accrual', value: `₱${d.thirteenth.toFixed(2)}`, note: d.thirteenthRate === undefined ? undefined : `${(d.thirteenthRate * 100).toFixed(2)}%` },
                      ]}
                    />
                  </div>
                </article>
              ))}

              <article className="overflow-hidden rounded-lg border border-slate-300 bg-white">
                <header className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-900">Grand total</h3>
                    <p className="mt-1 text-sm text-gray-700">Across {details.length} employees</p>
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-md bg-emerald-100 px-3 py-2 sm:min-w-48">
                    <span className="text-sm font-semibold text-emerald-950">Net pay</span>
                    <span className="text-lg font-bold tabular-nums text-emerald-950">₱{sum((detail) => detail.netPay).toFixed(2)}</span>
                  </div>
                </header>
                <div className="grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-4 sm:p-4">
                  <RegisterGroup
                    title="Work hours"
                    metrics={[
                      { label: 'Base pay hours', value: sum((detail) => detail.baseHoursPaid ?? 0).toFixed(2) },
                      { label: 'Overtime hours', value: sum((detail) => detail.overtimeHours ?? 0).toFixed(2) },
                      { label: 'Break hours', value: sum((detail) => detail.breakHours ?? 0).toFixed(2) },
                    ]}
                  />
                  <RegisterGroup
                    title="Earnings"
                    metrics={[
                      { label: 'Regular pay', value: `₱${sum((detail) => detail.regularPay).toFixed(2)}` },
                      { label: 'Overtime pay', value: `₱${sum((detail) => detail.overtimePay).toFixed(2)}` },
                      { label: 'Point pay', value: `₱${sum(pointPay).toFixed(2)}` },
                      { label: 'Task pay', value: `₱${sum(taskPay).toFixed(2)}` },
                      { label: 'Piece-rate pay', value: `₱${sum(piecePay).toFixed(2)}` },
                      { label: 'Commission', value: `₱${sum(commissionPay).toFixed(2)}` },
                      { label: 'Gross pay', value: `₱${sum((detail) => detail.grossPay).toFixed(2)}`, emphasized: true },
                    ]}
                  />
                  <RegisterGroup
                    title="Deductions"
                    metrics={[
                      { label: 'SSS', value: `₱${sum((detail) => detail.sssDeduction).toFixed(2)}` },
                      { label: 'PhilHealth', value: `₱${sum((detail) => detail.philHealthDeduction ?? 0).toFixed(2)}` },
                      { label: 'Pag-IBIG', value: `₱${sum((detail) => detail.pagIbigDeduction ?? 0).toFixed(2)}` },
                      { label: 'Total deductions', value: `₱${sum(deductions).toFixed(2)}`, emphasized: true },
                    ]}
                  />
                  <RegisterGroup
                    title="Employer costs"
                    metrics={[
                      { label: 'Employer shares', value: `₱${sum(employerShares).toFixed(2)}` },
                      { label: '13th-month accrual', value: `₱${sum((detail) => detail.thirteenth).toFixed(2)}` },
                    ]}
                  />
                </div>
              </article>
            </div>
          </details>
        </section>
      )}

    </div>
    {details.length > 0 && (
      <section aria-labelledby="payroll-print-title" className="payroll-print-document hidden print:block">
        <header className="payroll-print-header">
          <div>
            <p className="payroll-print-kicker">Inpay payroll</p>
            <h1 id="payroll-print-title">Payroll register</h1>
            <p>{companyLabel}</p>
          </div>
          <div className="payroll-print-period">
            <span>Pay period</span>
            <strong>{periodLabel}</strong>
          </div>
        </header>

        <div className="payroll-print-metrics">
          <div><span>Employees</span><strong>{details.length}</strong></div>
          <div><span>Gross payroll</span><strong>{printMoney(sum((detail) => detail.grossPay))}</strong></div>
          <div><span>Total deductions</span><strong>{printMoney(sum(deductions))}</strong></div>
          <div className="payroll-print-net-metric"><span>Take-home pay</span><strong>{printMoney(sum((detail) => detail.netPay))}</strong></div>
        </div>

        <p className="payroll-print-status">
          <strong>Status:</strong> {statusLabel}. All amounts are in Philippine pesos.
        </p>

        <h2 className="payroll-print-section-title">Payroll summary</h2>
        <table className="payroll-print-register">
          <caption className="sr-only">Payroll earnings and take-home pay by employee</caption>
          <colgroup>
            <col className="payroll-print-col-employee" />
            <col className="payroll-print-col-method" />
            <col />
            <col />
            <col />
            <col />
            <col />
            <col />
            <col />
            <col />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Employee</th>
              <th scope="col">Pay method</th>
              <th scope="col" className="numeric">Regular</th>
              <th scope="col" className="numeric">Overtime</th>
              <th scope="col" className="numeric">Points</th>
              <th scope="col" className="numeric">Task pay</th>
              <th scope="col" className="numeric">Piece pay</th>
              <th scope="col" className="numeric">Commission</th>
              <th scope="col" className="numeric">Gross</th>
              <th scope="col" className="numeric">Deductions</th>
              <th scope="col" className="numeric">Net pay</th>
            </tr>
          </thead>
          <tbody>
            {details.map((detail) => (
              <tr key={detail._id}>
                <th scope="row">
                  {detail.employee
                    ? `${detail.employee.firstname} ${detail.employee.lastname} (${detail.employee.employeeNo})`
                    : 'Employee record unavailable'}
                </th>
                <td>{payMethodLabel(detail)}</td>
                <td className="numeric">{printMoney(detail.regularPay)}</td>
                <td className="numeric">{printMoney(detail.overtimePay)}</td>
                <td className="numeric">{printMoney(pointPay(detail))}</td>
                <td className="numeric">{printMoney(taskPay(detail))}</td>
                <td className="numeric">{printMoney(piecePay(detail))}</td>
                <td className="numeric">{printMoney(commissionPay(detail))}</td>
                <td className="numeric">{printMoney(detail.grossPay)}</td>
                <td className="numeric">{printMoney(deductions(detail))}</td>
                <td className="numeric">{printMoney(detail.netPay)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={2}>Grand total</th>
              <td className="numeric">{printMoney(sum((detail) => detail.regularPay))}</td>
              <td className="numeric">{printMoney(sum((detail) => detail.overtimePay))}</td>
              <td className="numeric">{printMoney(sum(pointPay))}</td>
              <td className="numeric">{printMoney(sum(taskPay))}</td>
              <td className="numeric">{printMoney(sum(piecePay))}</td>
              <td className="numeric">{printMoney(sum(commissionPay))}</td>
              <td className="numeric">{printMoney(sum((detail) => detail.grossPay))}</td>
              <td className="numeric">{printMoney(sum(deductions))}</td>
              <td className="numeric">{printMoney(sum((detail) => detail.netPay))}</td>
            </tr>
          </tfoot>
        </table>

        <footer className="payroll-print-register-footer">
          <p>Employer contributions and 13th-month accruals are reported separately and are not deducted from net pay.</p>
          <p>Generated {new Date().toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </footer>

        <section className="payroll-print-payslips" aria-labelledby="payroll-print-payslips-title">
          <header className="payroll-print-payslips-heading">
            <p className="payroll-print-kicker">{companyLabel}</p>
            <h2 id="payroll-print-payslips-title">Individual payslips</h2>
            <p>{periodLabel} · {statusLabel}</p>
          </header>
          {details.map((detail) => (
            <article key={detail._id} className="payroll-print-slip">
              <header className="payroll-print-slip-header">
                <div>
                  <p className="payroll-print-kicker">{companyLabel}</p>
                  <h3>Employee pay statement</h3>
                </div>
                <div>
                  <span>Pay period</span>
                  <strong>{periodLabel}</strong>
                </div>
              </header>

              <div className="payroll-print-employee">
                <div>
                  <span>Employee</span>
                  <strong>
                    {detail.employee
                      ? `${detail.employee.firstname} ${detail.employee.lastname}`
                      : 'Employee record unavailable'}
                  </strong>
                </div>
                <div>
                  <span>Employee number</span>
                  <strong>{detail.employee?.employeeNo ?? '—'}</strong>
                </div>
                <div>
                  <span>Pay method</span>
                  <strong>{payMethodLabel(detail)}</strong>
                </div>
              </div>

              <div className="payroll-print-work">
                <div><span>Base hours</span><strong>{(detail.baseHoursPaid ?? 0).toFixed(2)}</strong></div>
                <div><span>Overtime hours</span><strong>{(detail.overtimeHours ?? 0).toFixed(2)}</strong></div>
                <div><span>Unpaid break</span><strong>{(detail.breakHours ?? 0).toFixed(2)} hrs</strong></div>
                <div><span>Rate per day</span><strong>{ratePerDayLabel(detail) === '—' ? '—' : printMoney(detail.ratePerDay ?? 0)}</strong></div>
                <div><span>Hourly rate</span><strong>{hourlyRateLabel(detail) === '—' ? '—' : printMoney(detail.hourlyRate ?? 0)}</strong></div>
              </div>

              <div className="payroll-print-slip-grid">
                <section>
                  <h4>Earnings</h4>
                  <dl>
                    <div><dt>Regular pay</dt><dd>{printMoney(detail.regularPay)}</dd></div>
                    <div>
                      <dt>Overtime pay</dt>
                      <dd>
                        {printMoney(detail.overtimePay)}
                        {detail.overtimeMultiplier !== undefined && detail.overtimeMultiplier > 0
                          ? ` · ${detail.overtimeMultiplier.toFixed(2)}×`
                          : ''}
                      </dd>
                    </div>
                    <div><dt>Output points</dt><dd>{(detail.pointsEarned ?? 0).toFixed(2)} pts</dd></div>
                    <div><dt>Point pay</dt><dd>{printMoney(pointPay(detail))}</dd></div>
                    <div><dt>Task pay</dt><dd>{printMoney(taskPay(detail))}</dd></div>
                    <div><dt>Piece-rate pay</dt><dd>{printMoney(piecePay(detail))}{(detail.pieceUnits ?? 0) > 0 ? ` · ${detail.pieceUnits?.toFixed(2)} units` : ''}</dd></div>
                    <div><dt>Commission</dt><dd>{printMoney(commissionPay(detail))}{(detail.commissionableSales ?? 0) > 0 ? ` · ${detail.commissionRate?.toFixed(2)}% of ${printMoney(detail.commissionableSales ?? 0)}` : ''}</dd></div>
                    <div className="payroll-print-subtotal"><dt>Gross pay</dt><dd>{printMoney(detail.grossPay)}</dd></div>
                  </dl>
                </section>
                <section>
                  <h4>Deductions</h4>
                  <dl>
                    <div><dt>SSS</dt><dd>{printMoney(detail.sssDeduction)}</dd></div>
                    <div><dt>PhilHealth</dt><dd>{printMoney(detail.philHealthDeduction ?? 0)}</dd></div>
                    <div><dt>Pag-IBIG</dt><dd>{printMoney(detail.pagIbigDeduction ?? 0)}</dd></div>
                    <div className="payroll-print-subtotal"><dt>Total deductions</dt><dd>{printMoney(deductions(detail))}</dd></div>
                  </dl>
                </section>
              </div>

              <div className="payroll-print-net">
                <span>Take-home pay</span>
                <strong>{printMoney(detail.netPay)}</strong>
              </div>

              <section className="payroll-print-employer">
                <h4>Employer contributions and accruals · not deducted from net pay</h4>
                <dl>
                  <div><dt>Employer shares</dt><dd>{printMoney(employerShares(detail))}</dd></div>
                  <div><dt>13th-month accrual</dt><dd>{printMoney(detail.thirteenth)}</dd></div>
                </dl>
              </section>
              <footer className="payroll-print-slip-footer">
                Keep this statement for your payroll records.
              </footer>
            </article>
          ))}
        </section>
      </section>
    )}
    </>
  );
}
