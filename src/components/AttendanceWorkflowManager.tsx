'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Check, RefreshCw, X } from 'lucide-react';

type ShiftEmployee = {
  _id: string;
  employeeNo: string;
  firstname: string;
  lastname: string;
  shiftSchedule?: { days: number[]; startTime: string; endTime: string };
};

type AttendanceRequestRow = {
  _id: string;
  kind: 'leave' | 'correction';
  leaveStartDate?: string;
  leaveEndDate?: string;
  workDate?: string;
  requestedTimeIn?: string;
  requestedTimeOut?: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  reviewNote?: string;
  employee?: { employeeNo: string; firstname: string; lastname: string } | null;
};

const WEEKDAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' },
];

const formatDate = (value?: string) => value
  ? new Date(value).toLocaleDateString('en-PH', { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' })
  : '—';

export default function AttendanceWorkflowManager() {
  const [employees, setEmployees] = useState<ShiftEmployee[]>([]);
  const [requests, setRequests] = useState<AttendanceRequestRow[]>([]);
  const [employeeId, setEmployeeId] = useState('');
  const [schedule, setSchedule] = useState({ days: [] as number[], startTime: '', endTime: '' });
  const [requestFilter, setRequestFilter] = useState<'Pending' | 'all'>('Pending');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [busyRequestId, setBusyRequestId] = useState('');
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const selectedEmployee = useMemo(
    () => employees.find((employee) => employee._id === employeeId),
    [employees, employeeId]
  );

  const loadRequests = async (filter = requestFilter) => {
    const response = await fetch(`/api/payroll/attendance/requests?status=${filter}`, { cache: 'no-store' });
    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message = typeof data === 'object' && data !== null && 'error' in data
        ? String(data.error)
        : 'Could not load attendance requests.';
      throw new Error(message);
    }
    setRequests(data as AttendanceRequestRow[]);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/payroll/attendance/schedules', { cache: 'no-store' }).then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.error || 'Could not load employee schedules.');
        return data as ShiftEmployee[];
      }),
      fetch('/api/payroll/attendance/requests?status=Pending', { cache: 'no-store' }).then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.error || 'Could not load attendance requests.');
        return data as AttendanceRequestRow[];
      }),
    ])
      .then(([employeeRows, requestRows]) => {
        if (!active) return;
        setEmployees(employeeRows);
        const firstEmployee = employeeRows[0];
        setEmployeeId((current) => current || firstEmployee?._id || '');
        if (firstEmployee) {
          const saved = firstEmployee.shiftSchedule;
          setSchedule(saved
            ? { days: saved.days, startTime: saved.startTime, endTime: saved.endTime }
            : { days: [], startTime: '', endTime: '' });
        }
        setRequests(requestRows);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load attendance workflow data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const saveSchedule = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedEmployee) return;
    setError('');
    setNotice('');
    setSavingSchedule(true);
    try {
      const response = await fetch(`/api/payroll/attendance/employees/${selectedEmployee._id}/schedule`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(schedule),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Could not save this schedule.');
      setEmployees((current) => current.map((employee) => employee._id === data._id ? data : employee));
      setNotice('Shift schedule saved. It is descriptive only and does not change paid hours.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this schedule.');
    } finally {
      setSavingSchedule(false);
    }
  };

  const reviewRequest = async (requestId: string, decision: 'Approved' | 'Rejected') => {
    setError('');
    setNotice('');
    setBusyRequestId(requestId);
    try {
      const response = await fetch(`/api/payroll/attendance/requests/${requestId}/review`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, reviewNote: reviewNotes[requestId] ?? '' }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Could not update this request.');
      setNotice(data?.message || 'Request reviewed.');
      await loadRequests();
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : 'Could not update this request.');
    } finally {
      setBusyRequestId('');
    }
  };

  const toggleDay = (day: number) => {
    setSchedule((current) => ({
      ...current,
      days: current.days.includes(day)
        ? current.days.filter((value) => value !== day)
        : [...current.days, day],
    }));
  };

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-white">Schedules and requests</h2>
        <p className="mt-1 text-sm text-gray-300">
          Set each employee’s expected work pattern and review leave or time corrections. Decisions do not alter attendance records or payroll.
        </p>
      </div>

      {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded border border-green-300 bg-green-50 p-3 text-sm text-green-800">{notice}</p>}

      <div className="grid gap-5 lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.4fr)]">
        <div className="rounded-lg border border-gray-200 bg-white p-5 shadow">
          <div className="flex items-center gap-2">
            <CalendarClock size={19} className="text-Inpay-700" />
            <h3 className="text-lg font-semibold">Employee shift schedule</h3>
          </div>
          <p className="mt-1 text-sm text-gray-600">Recurring days and local clock times; no payroll calculation uses this schedule.</p>
          {loading ? <p className="mt-4 text-sm text-gray-600">Loading schedules…</p> : employees.length === 0 ? (
            <p className="mt-4 text-sm text-gray-600">Add an active employee before setting a schedule.</p>
          ) : (
            <form onSubmit={saveSchedule} className="mt-4 space-y-4">
              <div>
                <label className="label" htmlFor="schedule-employee">Employee</label>
                <select
                  id="schedule-employee"
                  className="input"
                  value={employeeId}
                  onChange={(event) => {
                    const nextId = event.target.value;
                    const nextEmployee = employees.find((employee) => employee._id === nextId);
                    setEmployeeId(nextId);
                    const saved = nextEmployee?.shiftSchedule;
                    setSchedule(saved
                      ? { days: saved.days, startTime: saved.startTime, endTime: saved.endTime }
                      : { days: [], startTime: '', endTime: '' });
                  }}
                >
                  {employees.map((employee) => (
                    <option key={employee._id} value={employee._id}>
                      {employee.employeeNo} — {employee.firstname} {employee.lastname}
                    </option>
                  ))}
                </select>
              </div>
              <fieldset>
                <legend className="label">Work days</legend>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((day) => (
                    <label key={day.value} className={`cursor-pointer rounded border px-3 py-2 text-sm focus-within:ring-2 focus-within:ring-Inpay-500 ${
                      schedule.days.includes(day.value) ? 'border-Inpay-700 bg-Inpay-700 text-white' : 'border-gray-300 text-gray-700'
                    }`}>
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={schedule.days.includes(day.value)}
                        onChange={() => toggleDay(day.value)}
                      />
                      {day.label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="schedule-start">Starts</label>
                  <input id="schedule-start" className="input" type="time" value={schedule.startTime} onChange={(event) => setSchedule({ ...schedule, startTime: event.target.value })} required />
                </div>
                <div>
                  <label className="label" htmlFor="schedule-end">Ends</label>
                  <input id="schedule-end" className="input" type="time" value={schedule.endTime} onChange={(event) => setSchedule({ ...schedule, endTime: event.target.value })} required />
                </div>
              </div>
              <button type="submit" className="btn-primary w-full" disabled={savingSchedule || !selectedEmployee}>
                {savingSchedule ? 'Saving…' : 'Save schedule'}
              </button>
            </form>
          )}
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-5 shadow">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold">Leave and attendance requests</h3>
              <p className="mt-1 text-sm text-gray-600">Approval records the decision only; approved corrections remain requests.</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                className="input !w-auto"
                aria-label="Filter requests"
                value={requestFilter}
                onChange={(event) => {
                  const filter = event.target.value as 'Pending' | 'all';
                  setRequestFilter(filter);
                  void loadRequests(filter).catch((loadError: unknown) => setError(
                    loadError instanceof Error ? loadError.message : 'Could not refresh requests.'
                  ));
                }}
              >
                <option value="Pending">Pending</option>
                <option value="all">All requests</option>
              </select>
              <button type="button" className="btn-ghost border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400" onClick={() => void loadRequests().catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Could not refresh requests.'))}>
                <RefreshCw size={15} /> Refresh
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {requests.length === 0 ? (
              <p className="rounded border border-dashed border-gray-300 px-4 py-8 text-center text-sm text-gray-600">
                {requestFilter === 'Pending' ? 'No requests are waiting for review.' : 'No requests have been submitted.'}
              </p>
            ) : requests.map((requestRow) => {
              const employeeName = requestRow.employee
                ? `${requestRow.employee.firstname} ${requestRow.employee.lastname} (${requestRow.employee.employeeNo})`
                : 'Employee unavailable';
              return (
                <article key={requestRow._id} className="rounded-md border border-gray-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h4 className="font-semibold">{requestRow.kind === 'leave' ? 'Leave request' : 'Attendance correction'}</h4>
                      <p className="text-sm text-gray-600">{employeeName} · Submitted {formatDate(requestRow.submittedAt)}</p>
                    </div>
                    <span className={`badge ${requestRow.status === 'Approved' ? 'badge-ok' : requestRow.status === 'Rejected' ? 'badge-bad' : ''}`}>
                      {requestRow.status}
                    </span>
                  </div>
                  <p className="mt-3 text-sm font-medium text-gray-800">
                    {requestRow.kind === 'leave'
                      ? `${formatDate(requestRow.leaveStartDate)} to ${formatDate(requestRow.leaveEndDate)}`
                      : `${formatDate(requestRow.workDate)} · ${requestRow.requestedTimeIn ? `In ${requestRow.requestedTimeIn}` : ''}${requestRow.requestedTimeIn && requestRow.requestedTimeOut ? ' / ' : ''}${requestRow.requestedTimeOut ? `Out ${requestRow.requestedTimeOut}` : ''}`}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">{requestRow.reason}</p>
                  {requestRow.reviewNote && <p className="mt-2 text-sm text-gray-600">Manager note: {requestRow.reviewNote}</p>}
                  {requestRow.status === 'Pending' && (
                    <div className="mt-3 space-y-2">
                      <label className="sr-only" htmlFor={`review-note-${requestRow._id}`}>Manager note</label>
                      <textarea
                        id={`review-note-${requestRow._id}`}
                        className="input min-h-16"
                        maxLength={500}
                        placeholder="Optional note for the employee"
                        value={reviewNotes[requestRow._id] ?? ''}
                        onChange={(event) => setReviewNotes({ ...reviewNotes, [requestRow._id]: event.target.value })}
                      />
                      <div className="flex justify-end gap-2">
                        <button type="button" className="btn-ghost border-red-300 bg-white text-red-700 hover:bg-red-50 focus:ring-red-400" disabled={Boolean(busyRequestId)} onClick={() => void reviewRequest(requestRow._id, 'Rejected')}>
                          <X size={15} /> Reject
                        </button>
                        <button type="button" className="btn-primary" disabled={Boolean(busyRequestId)} onClick={() => void reviewRequest(requestRow._id, 'Approved')}>
                          <Check size={15} /> {busyRequestId === requestRow._id ? 'Saving…' : 'Approve'}
                        </button>
                      </div>
                    </div>
                  )}
                  {requestRow.reviewedBy && (
                    <p className="mt-2 text-xs text-gray-500">
                      Reviewed by {requestRow.reviewedBy}{requestRow.reviewedAt ? ` on ${formatDate(requestRow.reviewedAt)}` : ''}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
