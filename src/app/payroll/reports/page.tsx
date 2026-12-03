'use client';

import { useEffect, useState } from 'react';
import { FileDown, Printer } from 'lucide-react';
import { downloadDataSheetPdf } from '@/lib/datasheet-pdf';
import {
  payrollDataSheetSchema,
  payrollRunSchema,
  type PayrollDataSheetRow,
  type PayrollRunRow,
} from '@/lib/data-sheet-types';

type Detail = PayrollDataSheetRow;
type Run = PayrollRunRow;

const money = (value: number) => `PHP ${value.toFixed(2)}`;
const pointPay = (detail: Detail) => detail.pointPay ?? 0;
const deductions = (detail: Detail) => detail.totalDeductions ??
  detail.sssDeduction +
  (detail.philHealthDeduction ?? 0) +
  (detail.pagIbigDeduction ?? 0);
const employerShares = (detail: Detail) =>
  (detail.sssEmployerContribution ?? 0) +
  (detail.philHealthEmployerContribution ?? 0) +
  (detail.pagIbigEmployerContribution ?? 0);

export default function ReportsPage() {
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
        { header: 'Pay method', value: (detail) => detail.payMethod === 'points' ? 'Output points' : 'Time-based' },
        { header: 'Base hrs', value: (detail) => (detail.baseHoursPaid ?? 0).toFixed(2) },
        { header: 'OT hrs', value: (detail) => (detail.overtimeHours ?? 0).toFixed(2) },
        { header: 'Regular pay', value: (detail) => money(detail.regularPay) },
        { header: 'Overtime pay', value: (detail) => money(detail.overtimePay) },
        { header: 'Points', value: (detail) => (detail.pointsEarned ?? 0).toFixed(2) },
        { header: 'Point pay', value: (detail) => money(pointPay(detail)) },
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

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-white">Reports & Payslips</h1>
      </div>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      <div className="bg-white rounded-lg shadow border border-gray-200 p-6">
        <form onSubmit={(e) => { e.preventDefault(); loadDetails(); }} className="flex gap-4 items-end">
          <div>
            <label className="label" htmlFor="payroll-run-select">Select Payroll Run</label>
            <select
              id="payroll-run-select"
              className="input"
              value={selectedRun}
              onChange={(e) => setSelectedRun(e.target.value)}
            >
              <option value="">— Choose a run —</option>
              {runs.map((r) => (
                <option key={r._id} value={r._id}>
                  {new Date(r.periodStart).toLocaleDateString()} — {new Date(r.periodEnd).toLocaleDateString()} ({r.status})
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn-primary">View</button>
          <button
            type="button"
            className="btn-ghost border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400"
            onClick={downloadReport}
            disabled={!details.length}
          >
            <FileDown size={18} /> Download PDF
          </button>
          <button
            type="button"
            className="btn-ghost border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400"
            onClick={print}
            disabled={!details.length}
          >
            <Printer size={18} /> Print
          </button>
        </form>
      </div>

      {loading ? (
        <p className="text-white text-center py-8">Loading...</p>
      ) : details.length === 0 ? (
        <p className="text-white text-center py-8">No payslips yet. Compute payroll first.</p>
      ) : (
        <div className="bg-white rounded-lg shadow border border-gray-200">
          <p className="px-4 pt-4 text-sm text-gray-700">
            Gross includes regular, overtime, and approved point earnings. Net pay subtracts employee contributions.
            Employer shares are reported separately; 13th-month accrual is not deducted from take-home pay.
          </p>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Pay method</th>
                  <th className="text-right">Base Pay Hrs</th>
                  <th className="text-right">OT Hrs</th>
                  <th className="text-right">Break Hrs</th>
                  <th className="text-right">Hourly Rate</th>
                  <th className="text-right">Regular Pay</th>
                  <th className="text-right">Overtime Pay</th>
                  <th className="text-right">Point Pay</th>
                  <th className="text-right">Gross</th>
                  <th className="text-right">SSS</th>
                  <th className="text-right">PhilHealth</th>
                  <th className="text-right">Pag-IBIG</th>
                  <th className="text-right">Total Deductions</th>
                  <th className="text-right">Employer Shares</th>
                  <th className="text-right">13th Accrual</th>
                  <th className="text-right">Net Pay</th>
                </tr>
              </thead>
              <tbody>
                {details.map((d) => (
                  <tr key={d._id}>
                    <td>
                      {d.employee
                        ? `${d.employee.employeeNo} - ${d.employee.firstname} ${d.employee.lastname}`
                        : 'Employee record unavailable'}
                    </td>
                    <td>{d.payMethod === 'points' ? 'Output points' : 'Time-based'}</td>
                    <td className="text-right">{d.baseHoursPaid?.toFixed(2) ?? '—'}</td>
                    <td className="text-right">{d.overtimeHours?.toFixed(2) ?? '—'}</td>
                    <td className="text-right">{d.breakHours?.toFixed(2) ?? '—'}</td>
                    <td className="text-right">{d.hourlyRate === undefined ? '—' : `₱${d.hourlyRate.toFixed(2)}`}</td>
                    <td className="text-right">₱{d.regularPay.toFixed(2)}</td>
                    <td className="text-right">
                      ₱{d.overtimePay.toFixed(2)}
                      {d.overtimeMultiplier !== undefined && (
                        <span className="block text-xs text-gray-600">×{d.overtimeMultiplier.toFixed(2)}</span>
                      )}
                    </td>
                    <td className="text-right">
                      ₱{pointPay(d).toFixed(2)}
                      {(d.pointsEarned ?? 0) > 0 && (
                        <span className="block text-xs text-gray-600">{d.pointsEarned?.toFixed(2)} pts</span>
                      )}
                    </td>
                    <td className="text-right">₱{d.grossPay.toFixed(2)}</td>
                    <td className="text-right">
                      ₱{d.sssDeduction.toFixed(2)}
                      {d.sssRate !== undefined && (
                        <span className="block text-xs text-gray-600">{(d.sssRate * 100).toFixed(2)}%</span>
                      )}
                    </td>
                    <td className="text-right">₱{(d.philHealthDeduction ?? 0).toFixed(2)}</td>
                    <td className="text-right">₱{(d.pagIbigDeduction ?? 0).toFixed(2)}</td>
                    <td className="text-right">₱{deductions(d).toFixed(2)}</td>
                    <td className="text-right">₱{employerShares(d).toFixed(2)}</td>
                    <td className="text-right">
                      ₱{d.thirteenth.toFixed(2)}
                      {d.thirteenthRate !== undefined && (
                        <span className="block text-xs text-gray-600">{(d.thirteenthRate * 100).toFixed(2)}%</span>
                      )}
                    </td>
                    <td className="text-right font-bold">₱{d.netPay.toFixed(2)}</td>
                  </tr>
                ))}
                <tr className="font-bold bg-gray-50">
                  <td>Grand Total</td>
                  <td></td>
                  <td className="text-right">
                    {details.reduce((sum, detail) => sum + (detail.baseHoursPaid ?? 0), 0).toFixed(2)}
                  </td>
                  <td className="text-right">
                    {details.reduce((sum, detail) => sum + (detail.overtimeHours ?? 0), 0).toFixed(2)}
                  </td>
                  <td className="text-right">
                    {details.reduce((sum, detail) => sum + (detail.breakHours ?? 0), 0).toFixed(2)}
                  </td>
                  <td className="text-right"></td>
                  <td className="text-right">₱{details.reduce((sum, detail) => sum + detail.regularPay, 0).toFixed(2)}</td>
                  <td className="text-right">₱{details.reduce((sum, detail) => sum + detail.overtimePay, 0).toFixed(2)}</td>
                  <td className="text-right">₱{details.reduce((sum, detail) => sum + pointPay(detail), 0).toFixed(2)}</td>
                  <td className="text-right">₱{details.reduce((sum, detail) => sum + detail.grossPay, 0).toFixed(2)}</td>
                  <td className="text-right">₱{details.reduce((sum, detail) => sum + detail.sssDeduction, 0).toFixed(2)}</td>
                  <td className="text-right">₱{details.reduce((sum, detail) => sum + (detail.philHealthDeduction ?? 0), 0).toFixed(2)}</td>
                  <td className="text-right">₱{details.reduce((sum, detail) => sum + (detail.pagIbigDeduction ?? 0), 0).toFixed(2)}</td>
                  <td className="text-right">₱{details.reduce((sum, detail) => sum + deductions(detail), 0).toFixed(2)}</td>
                  <td className="text-right">₱{details.reduce((sum, detail) => sum + employerShares(detail), 0).toFixed(2)}</td>
                  <td className="text-right">₱{details.reduce((sum, detail) => sum + detail.thirteenth, 0).toFixed(2)}</td>
                  <td className="text-right">₱{details.reduce((sum, detail) => sum + detail.netPay, 0).toFixed(2)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="print-only mt-8">
        <h2 className="text-xl font-bold mb-4">Payslip</h2>
        {details.map((d) => (
          <div key={d._id} className="border border-gray-300 p-6 mb-6">
            <h3 className="font-bold">
              {d.employee
                ? `${d.employee.employeeNo} - ${d.employee.firstname} ${d.employee.lastname}`
                : 'Employee record unavailable'}
            </h3>
            <p className="text-sm text-gray-800">Pay method: {d.payMethod === 'points' ? 'Output points' : 'Time-based'}</p>
            <p className="text-sm text-gray-800">Base-pay hours: {d.baseHoursPaid?.toFixed(2) ?? '—'}</p>
            <p className="text-sm text-gray-800">Overtime hours: {d.overtimeHours?.toFixed(2) ?? '—'}</p>
            <p className="text-sm text-gray-800">Unpaid break: {d.breakHours?.toFixed(2) ?? '—'} hours</p>
            <p className="text-sm text-gray-800">Regular pay: ₱{d.regularPay.toFixed(2)}</p>
            <p className="text-sm text-gray-800">Overtime pay: ₱{d.overtimePay.toFixed(2)}</p>
            <p className="text-sm text-gray-800">Output points: {(d.pointsEarned ?? 0).toFixed(2)} (₱{pointPay(d).toFixed(2)})</p>
            <p className="text-sm text-gray-800">Gross pay: ₱{d.grossPay.toFixed(2)}</p>
            <p className="text-sm text-gray-800">SSS: ₱{d.sssDeduction.toFixed(2)}</p>
            <p className="text-sm text-gray-800">PhilHealth: ₱{(d.philHealthDeduction ?? 0).toFixed(2)}</p>
            <p className="text-sm text-gray-800">Pag-IBIG: ₱{(d.pagIbigDeduction ?? 0).toFixed(2)}</p>
            <p className="text-sm text-gray-800">Total deductions: ₱{deductions(d).toFixed(2)}</p>
            <p className="text-sm text-gray-800">Employer contributions: ₱{employerShares(d).toFixed(2)}</p>
            <p className="text-sm text-gray-800">13th-month accrual (not deducted): ₱{d.thirteenth.toFixed(2)}</p>
            <p className="text-sm text-gray-800">Net pay: ₱{d.netPay.toFixed(2)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
