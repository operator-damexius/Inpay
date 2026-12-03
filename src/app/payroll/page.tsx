'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Maximize2, X } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

type AttendanceRecord = {
  _id: string;
  employee: { firstname: string; lastname: string } | null;
  workDate: string;
  timeIn?: string;
  timeOut?: string;
  totalHours: number;
};

type PayrollDashboardData = {
  totalEmployees: number;
  presentToday: number;
  openRuns: number;
  activeRuns: {
    _id: string;
    periodStart: string;
    periodEnd: string;
    status: 'Open' | 'Review';
  }[];
  latestRun: { periodStart: string; periodEnd: string; netPay: number | null } | null;
  payrollHistory: { periodStart: string; periodEnd: string; status: string; netPay: number }[];
  recentAttendance: AttendanceRecord[];
};

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(amount);
const formatCompactCurrency = (amount: number) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(amount);
const CHART_TOOLTIP_CONTENT_STYLE = {
  backgroundColor: '#132A3D',
  border: '1px solid rgba(255, 255, 255, 0.15)',
  borderRadius: '8px',
  color: '#FFFFFF',
};
const CHART_TOOLTIP_LABEL_STYLE = { color: '#A6B9C7' };
const CHART_TOOLTIP_ITEM_STYLE = { color: '#FFFFFF' };

function formatPeriod(periodStart: string, periodEnd: string) {
  const start = new Date(periodStart);
  const end = new Date(periodEnd);
  const startLabel = start.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
  const endLabel = end.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
  return `${startLabel} – ${endLabel}, ${end.getFullYear()}`;
}

function formatElapsedTime(timeIn: string, now: number) {
  const startTime = new Date(timeIn).getTime();
  if (!Number.isFinite(startTime)) return 'Elapsed time unavailable';

  const elapsedMinutes = Math.max(0, Math.floor((now - startTime) / 60_000));
  const hours = Math.floor(elapsedMinutes / 60);
  const minutes = elapsedMinutes % 60;
  return `${hours}h ${minutes}m`;
}

function PayrollHistoryChart({
  periods,
  expanded = false,
}: {
  periods: PayrollDashboardData['payrollHistory'];
  expanded?: boolean;
}) {
  const chartData = periods.map((period) => ({
    period: formatPeriod(period.periodStart, period.periodEnd),
    netPay: period.netPay,
  }));

  return (
    <div className={`chart-dark ${expanded ? 'h-[60vh] min-h-96 w-full' : 'h-80 w-full'}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{ top: 8, right: 24, bottom: 8, left: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis
            type="number"
            tick={{ fontSize: 11 }}
            tickFormatter={formatCompactCurrency}
            domain={[0, 'auto']}
          />
          <YAxis
            type="category"
            dataKey="period"
            width={145}
            tick={{ fontSize: expanded ? 13 : 11 }}
            interval={0}
          />
          <Tooltip
            formatter={(value) => [formatCurrency(Number(value)), 'Net pay']}
            contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
            labelStyle={CHART_TOOLTIP_LABEL_STYLE}
            itemStyle={CHART_TOOLTIP_ITEM_STYLE}
          />
          <Bar dataKey="netPay" name="Net pay" fill="#2563eb" radius={[0, 4, 4, 0]} barSize={24} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function PayrollDashboard() {
  const [data, setData] = useState<PayrollDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [currentTime, setCurrentTime] = useState<number | null>(null);

  useEffect(() => {
    fetch('/api/payroll/dashboard')
      .then(async (response) => {
        if (!response.ok) {
          const result = await response.json().catch(() => null);
          throw new Error(result?.error || 'Unable to load payroll dashboard.');
        }
        return response.json();
      })
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const updateTime = () => setCurrentTime(Date.now());
    updateTime();
    const intervalId = window.setInterval(updateTime, 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  const metric = (value: string | number) => loading ? 'Loading...' : error ? '—' : value;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-chalk">Payroll Dashboard</h1>
        <p className="text-mist">Manage employees, attendance, and payroll runs.</p>
      </div>

      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
          <p className="text-xs font-semibold text-mist uppercase tracking-wider">Total Employees</p>
          <p className="text-2xl font-bold text-chalk mt-1">{metric(data?.totalEmployees ?? '—')}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
          <p className="text-xs font-semibold text-mist uppercase tracking-wider">Present Today</p>
          <p className="text-2xl font-bold text-chalk mt-1">{metric(data?.presentToday ?? '—')}</p>
        </div>
        <Link
          href="/payroll/payroll"
          className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur transition-colors hover:border-cyan-300/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
        >
          <p className="text-xs font-semibold text-mist uppercase tracking-wider">Runs needing attention</p>
          <p className="text-2xl font-bold text-chalk mt-1">{metric(data?.openRuns ?? '—')}</p>
          <span className="mt-1 block text-xs font-medium text-cyan-300">Open payroll runs</span>
        </Link>
        <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
          <p className="text-xs font-semibold text-mist uppercase tracking-wider">Net Pay (Latest Processed Run)</p>
          <p className="text-2xl font-bold text-chalk mt-1">
            {loading || error
              ? metric('—')
              : data?.latestRun?.netPay !== null && data?.latestRun
                ? formatCurrency(data.latestRun.netPay)
                : '—'}
          </p>
          {!loading && !error && data?.latestRun && (
            <p className="text-xs text-mist mt-1">
              {data.latestRun.netPay === null
                ? 'Payroll details not computed'
                : `${new Date(data.latestRun.periodStart).toLocaleDateString()} – ${new Date(data.latestRun.periodEnd).toLocaleDateString()}`}
            </p>
          )}
          {!loading && !error && !data?.latestRun && (
            <p className="text-xs text-mist mt-1">No processed payroll yet</p>
          )}
        </div>
      </div>

      {!loading && !error && data?.activeRuns.length ? (
        <section className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-chalk">Payroll runs to finish</h2>
              <p className="text-sm text-mist">
                {data.openRuns} {data.openRuns === 1 ? 'run needs' : 'runs need'} a next step.
              </p>
            </div>
            <Link href="/payroll/payroll" className="btn-primary">
              Review payroll runs
            </Link>
          </div>
          <ul className="divide-y divide-white/10">
            {data.activeRuns.map((run) => (
              <li
                key={run._id}
                className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="font-medium text-chalk">
                  {formatPeriod(run.periodStart, run.periodEnd)}
                </span>
                <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                  run.status === 'Review'
                    ? 'bg-amber-300/15 text-amber-200'
                    : 'bg-cyan-300/15 text-cyan-200'
                }`}>
                  {run.status === 'Review' ? 'Needs review' : 'Ready to compute'}
                </span>
              </li>
            ))}
          </ul>
          {data.openRuns > data.activeRuns.length && (
            <p className="mt-3 text-sm text-mist">
              Showing the {data.activeRuns.length} most recent runs.{' '}
              <Link href="/payroll/payroll" className="font-medium text-cyan-300 underline underline-offset-2">
                View all {data.openRuns} runs
              </Link>
            </p>
          )}
        </section>
      ) : null}

      <section className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
        <div className="mb-3 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-chalk">Net Pay by Pay Period</h2>
            <p className="text-sm text-mist">Latest 6 processed payroll runs</p>
          </div>
          {!loading && !error && data?.payrollHistory.length ? (
            <button
              type="button"
              className="btn-ghost px-3 py-2"
              onClick={() => setHistoryExpanded(true)}
              aria-label="Enlarge net pay by pay period chart"
              title="Enlarge chart"
            >
              <Maximize2 size={16} />
              <span className="sr-only">Enlarge chart</span>
            </button>
          ) : null}
        </div>
        {loading ? (
          <p className="py-8 text-center text-sm text-mist">Loading payroll history...</p>
        ) : error ? (
          <p className="py-8 text-center text-sm text-red-400" role="alert">{error}</p>
        ) : data?.payrollHistory.length ? (
          <PayrollHistoryChart periods={data.payrollHistory} />
        ) : (
          <div className="py-6 text-center">
            <p className="text-sm font-medium text-chalk">No processed payroll yet.</p>
            <p className="mt-1 text-sm text-mist">Net pay trends will appear after a run is processed.</p>
            <Link href="/payroll/payroll" className="mt-3 inline-block text-sm font-medium text-cyan-300 underline underline-offset-2">
              Open payroll runs
            </Link>
          </div>
        )}
      </section>

      {historyExpanded && data?.payrollHistory.length ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="expanded-payroll-history-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setHistoryExpanded(false);
          }}
        >
          <div className="w-full max-w-7xl rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 id="expanded-payroll-history-title" className="text-xl font-bold text-chalk">
                  Net Pay by Pay Period
                </h2>
                <p className="text-sm text-mist">Latest 6 processed payroll runs</p>
              </div>
              <button
                type="button"
                className="btn-ghost px-3 py-2"
                onClick={() => setHistoryExpanded(false)}
                aria-label="Close enlarged payroll chart"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>
            <PayrollHistoryChart periods={data.payrollHistory} expanded />
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
            <h2 className="text-lg font-semibold text-chalk mb-4">Recent Attendance</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left text-mist">
                <thead>
                  <tr className="border-b border-white/10 bg-white/5">
                    <th className="px-4 py-3 font-semibold text-mist">Employee</th>
                    <th className="px-4 py-3 font-semibold text-mist">Date</th>
                    <th className="px-4 py-3 font-semibold text-mist">Time In</th>
                    <th className="px-4 py-3 font-semibold text-mist">Time Out</th>
                    <th className="px-4 py-3 font-semibold text-mist text-right">Hours</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={5} className="px-4 py-3 text-center text-mist">Loading...</td></tr>
                  ) : error ? (
                    <tr><td colSpan={5} className="px-4 py-3 text-center text-mist">Attendance is unavailable.</td></tr>
                  ) : data?.recentAttendance.length ? (
                    data.recentAttendance.map((record) => (
                      <tr key={record._id}>
                        <td className="px-4 py-3 border-b border-white/10">
                          {record.employee
                            ? `${record.employee.firstname} ${record.employee.lastname}`
                            : 'Employee unavailable'}
                        </td>
                        <td className="px-4 py-3 border-b border-white/10">{new Date(record.workDate).toLocaleDateString()}</td>
                        <td className="px-4 py-3 border-b border-white/10">
                          {record.timeIn ? new Date(record.timeIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                        </td>
                        <td className="px-4 py-3 border-b border-white/10">
                          {record.timeOut ? new Date(record.timeOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                        </td>
                        <td className="px-4 py-3 border-b border-white/10 text-right">
                          {record.timeIn && !record.timeOut ? (
                            <span className="whitespace-nowrap text-cyan-200">
                              In progress · {currentTime === null
                                ? 'Updating'
                                : `${formatElapsedTime(record.timeIn, currentTime)} elapsed`}
                            </span>
                          ) : (
                            `${record.totalHours.toFixed(2)} h`
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan={5} className="px-4 py-3 text-center text-mist">No attendance records yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
          <h2 className="text-lg font-semibold text-chalk mb-4">Quick Actions</h2>
          <div className="space-y-3">
            <Link href="/payroll/payroll" className="btn-primary w-full">
              {data?.openRuns ? 'Review payroll runs' : 'Process Payroll'}
            </Link>
            <Link href="/payroll/attendance" className="btn-ghost w-full">
              Record Attendance
            </Link>
            <Link href="/payroll/tasks" className="btn-ghost w-full">
              Paid Tasks
            </Link>
            <Link href="/payroll/commission-sales" className="btn-ghost w-full">
              Commission Sales
            </Link>
            <Link href="/payroll/employees" className="btn-ghost w-full">
              + Add Employee
            </Link>
            <Link href="/payroll/reports" className="btn-ghost w-full">
              Reports & Payslips
            </Link>
            <Link href="/payroll/employee-accounts" className="btn-ghost w-full">
              Employee Accounts
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
