'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { LogIn, LogOut, RefreshCw, KeyRound } from 'lucide-react';
import EmployeePortalShell from '@/components/EmployeePortalShell';

type Config = {
  businessName: string;
  standardHours: number;
  unpaidBreakHours: number;
  timezone: string;
};

type Summary = {
  standardHours: number;
  unpaidBreakHours: number;
  elapsedHours: number | null;
  paidHours: number;
  overtimeHours: number;
  undertimeHours: number | null;
  complete: boolean;
};

type AttendanceRecord = {
  _id: string;
  workDate: string;
  timeIn: string | null;
  timeOut: string | null;
  totalHours: number;
  overtimeHours: number;
  breakHours: number;
};

type ClockResult = {
  employee: { employeeNo: string; name: string };
  action: 'time_in' | 'time_out';
  nextAction: 'time_in' | 'time_out';
  record: { workDate: string; timeIn: string | null; timeOut: string | null };
  summary: Summary;
  recent: AttendanceRecord[];
};

type RecordsResult = {
  employee: { employeeNo: string; name: string };
  recent: AttendanceRecord[];
};

type EmployeeAttendanceRequest = {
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
  reviewNote?: string;
};

const fmtDateTime = (value?: string | null) =>
  value
    ? new Date(value).toLocaleString('en-PH', {
        year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
      })
    : '—';
const fmtRequestDate = (value?: string) =>
  value ? new Date(value).toLocaleDateString('en-PH', { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' }) : '—';
const fmtHours = (value?: number | null) =>
  value === null || value === undefined ? '—' : `${value.toFixed(2)} h`;

async function readJson<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof data === 'object' && data !== null && 'error' in data && typeof data.error === 'string'
        ? data.error
        : 'Request failed. Please try again.';
    throw new Error(message);
  }
  return data as T;
}

export default function AttendancePage() {
  const [config, setConfig] = useState<Config | null>(null);
  const [employeeNo, setEmployeeNo] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ClockResult | null>(null);
  const [records, setRecords] = useState<RecordsResult | null>(null);
  const [showPinForm, setShowPinForm] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinStatus, setPinStatus] = useState('');
  const [nextAction, setNextAction] = useState<'time_in' | 'time_out'>('time_in');
  const [openSince, setOpenSince] = useState<string | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const skipStatusReset = useRef(false);
  const [requestPin, setRequestPin] = useState('');
  const [requestKind, setRequestKind] = useState<'leave' | 'correction'>('leave');
  const [leaveStartDate, setLeaveStartDate] = useState('');
  const [leaveEndDate, setLeaveEndDate] = useState('');
  const [correctionDate, setCorrectionDate] = useState('');
  const [correctionTimeIn, setCorrectionTimeIn] = useState('');
  const [correctionTimeOut, setCorrectionTimeOut] = useState('');
  const [requestReason, setRequestReason] = useState('');
  const [myRequests, setMyRequests] = useState<EmployeeAttendanceRequest[]>([]);
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [requestNotice, setRequestNotice] = useState('');

  useEffect(() => {
    fetch('/api/attendance/config')
      .then(readJson<Config>)
      .then(setConfig)
      .catch(() => setConfig(null));
  }, []);

  const credentialsValid = employeeNo.trim().length > 0 && /^\d{4}$/.test(pin);

  useEffect(() => {
    if (!credentialsValid) {
      if (skipStatusReset.current) {
        skipStatusReset.current = false;
        return;
      }
      void Promise.resolve().then(() => {
        setNextAction('time_in');
        setOpenSince(null);
      });
      return;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      setCheckingStatus(true);
      try {
        const data = await readJson<{ nextAction: 'time_in' | 'time_out'; openSince: string | null }>(
          await fetch('/api/attendance/status', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ employeeNo: employeeNo.trim(), pin }),
          })
        );
        if (active) {
          setNextAction(data.nextAction);
          setOpenSince(data.openSince);
        }
      } catch {
        if (active) {
          setNextAction('time_in');
          setOpenSince(null);
        }
      } finally {
        if (active) setCheckingStatus(false);
      }
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [credentialsValid, employeeNo, pin]);

  const clock = useCallback(async () => {
    if (!credentialsValid) {
      setError('Enter your employee ID and 4-digit PIN.');
      return;
    }
    setBusy(true);
    setError('');
    setRecords(null);
    try {
      const data = await readJson<ClockResult>(await fetch('/api/attendance/clock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeNo: employeeNo.trim(), pin, action: nextAction }),
      }));
      setResult(data);
      skipStatusReset.current = true;
      setNextAction(data.nextAction);
      setOpenSince(data.action === 'time_in' ? data.record.timeIn : null);
      setPin('');
    } catch (requestError) {
      setResult(null);
      setError(requestError instanceof Error ? requestError.message : 'Could not record attendance.');
    } finally {
      setBusy(false);
    }
  }, [credentialsValid, employeeNo, pin, nextAction]);

  const viewRecords = async () => {
    if (!credentialsValid) {
      setError('Enter your employee ID and 4-digit PIN.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const data = await readJson<RecordsResult>(await fetch('/api/attendance/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeNo: employeeNo.trim(), pin }),
      }));
      setRecords(data);
      setResult(null);
    } catch (requestError) {
      setRecords(null);
      setError(requestError instanceof Error ? requestError.message : 'Could not load your records.');
    } finally {
      setBusy(false);
    }
  };

  const changePin = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setPinStatus('');
    if (!/^\d{4}$/.test(currentPin) || !/^\d{4}$/.test(newPin)) {
      setPinStatus('PINs must be exactly 4 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinStatus('New PIN and confirmation do not match.');
      return;
    }
    setBusy(true);
    try {
      await readJson(await fetch('/api/attendance/pin', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeNo: employeeNo.trim(), currentPin, newPin }),
      }));
      setPinStatus('PIN updated. Use your new PIN next time.');
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setShowPinForm(false);
    } catch (requestError) {
      setPinStatus(requestError instanceof Error ? requestError.message : 'Could not update PIN.');
    } finally {
      setBusy(false);
    }
  };

  const sendAttendanceRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    setRequestError('');
    setRequestNotice('');
    setRequestBusy(true);
    try {
      const requestDetails = requestKind === 'leave'
        ? { kind: requestKind, leaveStartDate, leaveEndDate, reason: requestReason }
        : {
            kind: requestKind,
            workDate: correctionDate,
            requestedTimeIn: correctionTimeIn || undefined,
            requestedTimeOut: correctionTimeOut || undefined,
            reason: requestReason,
          };
      await readJson(await fetch('/api/attendance/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intent: 'create',
          employeeNo: employeeNo.trim(),
          pin: requestPin,
          ...requestDetails,
        }),
      }));
      setRequestNotice('Request sent to your manager for review.');
      setRequestReason('');
      setRequestPin('');
      setCorrectionTimeIn('');
      setCorrectionTimeOut('');
    } catch (requestFailure) {
      setRequestError(requestFailure instanceof Error ? requestFailure.message : 'Could not submit your request.');
    } finally {
      setRequestBusy(false);
    }
  };

  const loadMyRequests = async () => {
    setRequestError('');
    setRequestNotice('');
    setRequestBusy(true);
    try {
      const data = await readJson<EmployeeAttendanceRequest[]>(await fetch('/api/attendance/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intent: 'list', employeeNo: employeeNo.trim(), pin: requestPin }),
      }));
      setMyRequests(data);
    } catch (requestFailure) {
      setRequestError(requestFailure instanceof Error ? requestFailure.message : 'Could not load your requests.');
    } finally {
      setRequestBusy(false);
    }
  };

  const visibleRecords = result?.recent ?? records?.recent ?? [];
  const savedBusinessName = config?.businessName.trim();
  const attendanceBusinessName = savedBusinessName && savedBusinessName.toLowerCase() !== 'na'
    ? savedBusinessName
    : 'Inpay';

  return (
    <EmployeePortalShell
      businessName={attendanceBusinessName}
      sectionLabel="Employee attendance"
      actionHref="/employee/tasks"
      actionLabel="Submit task"
    >
        <section className="rounded-2xl border border-signal/20 bg-ink-800 p-6 shadow-2xl shadow-black/30 sm:p-8">
          <h1 className="font-display text-3xl font-semibold text-chalk sm:text-4xl">Time In / Time Out</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-mist">
            Enter your employee ID and 4-digit PIN to record your own attendance.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-mist" htmlFor="employee-no">Employee ID number</label>
              <input
                id="employee-no"
                className="kiosk-input min-h-12 border-white/25 placeholder:text-mist/80"
                value={employeeNo}
                onChange={(event) => setEmployeeNo(event.target.value)}
                placeholder="e.g. EMP-001"
                maxLength={50}
                autoComplete="off"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-mist" htmlFor="employee-pin">4-digit PIN</label>
              <input
                id="employee-pin"
                className="kiosk-input min-h-12 border-white/25 placeholder:text-mist/80"
                type="password"
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={4}
                value={pin}
                onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="••••"
                autoComplete="off"
              />
            </div>
          </div>

          {openSince && (
            <div role="status" className="mt-4 rounded-xl border border-signal/40 bg-signal/10 p-3 text-sm leading-6 text-signal">
              You are currently clocked in since <strong>{fmtDateTime(openSince)}</strong>. Tap Time Out when you finish your shift.
            </div>
          )}
          {error && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
          {pinStatus && <p role="status" className="mt-4 rounded-xl bg-signal/10 p-3 text-sm text-signal">{pinStatus}</p>}

          <div className="mt-5">
            <button
              type="button"
              className="cta-primary min-h-16 w-full justify-center py-4 text-lg"
              disabled={busy || !credentialsValid || checkingStatus}
              onClick={() => void clock()}
            >
              {checkingStatus
                ? 'Checking your status...'
                : busy
                  ? 'Recording...'
                  : nextAction === 'time_in'
                    ? <><LogIn size={22} /> Time In</>
                    : <><LogOut size={22} /> Time Out</>}
            </button>
            <p className="mt-2 text-center text-sm leading-5 text-mist">
              One tap is enough — the system knows whether you are starting or ending your shift.
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-signal transition-colors hover:bg-white/5 hover:text-chalk focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 focus-visible:ring-offset-ink-800 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={() => void viewRecords()}
              disabled={busy || !credentialsValid}
            >
              View my recent attendance
            </button>
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-mist transition-colors hover:bg-white/5 hover:text-chalk focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 focus-visible:ring-offset-ink-800"
              onClick={() => { setShowPinForm((value) => !value); setPinStatus(''); }}
            >
              Change my PIN
            </button>
          </div>
        </section>

        {result && (
          <section className="rounded-2xl border border-green-500/30 bg-green-500/10 p-6 shadow-2xl shadow-black/30 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-green-300">
                  {result.action === 'time_in' ? 'Time in recorded' : 'Time out recorded'}
                </p>
                <p className="text-lg font-bold text-chalk">{result.employee.name}</p>
                <p className="text-xs text-mist">{result.employee.employeeNo}</p>
              </div>
              <span className="rounded-md bg-white/10 px-3 py-1 text-xs font-medium text-green-300">
                {result.action === 'time_in' ? 'Clock in' : 'Clock out'}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                <p className="text-xs font-semibold text-mist">Time in</p>
                <p className="mt-1 text-sm font-medium text-chalk">{fmtDateTime(result.record.timeIn)}</p>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                <p className="text-xs font-semibold text-mist">Time out</p>
                <p className="mt-1 text-sm font-medium text-chalk">{fmtDateTime(result.record.timeOut)}</p>
              </div>
            </div>

            {result.summary.complete ? (
              <>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                    <p className="text-xs font-semibold text-mist">Elapsed</p>
                    <p className="text-base font-bold text-chalk">{fmtHours(result.summary.elapsedHours)}</p>
                  </div>
                  <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                    <p className="text-xs font-semibold text-mist">Unpaid break</p>
                    <p className="text-base font-bold text-chalk">{fmtHours(result.summary.unpaidBreakHours)}</p>
                  </div>
                  <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                    <p className="text-xs font-semibold text-mist">Overtime</p>
                    <p className="text-base font-bold text-signal">{fmtHours(result.summary.overtimeHours)}</p>
                  </div>
                  <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                    <p className="text-xs font-semibold text-mist">Undertime</p>
                    <p className="text-base font-bold text-amber-400">{fmtHours(result.summary.undertimeHours)}</p>
                  </div>
                </div>
                <div className="mt-3 rounded-xl bg-white/5 border border-white/10 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-mist">Paid hours today</span>
                    <span className="text-xl font-bold text-chalk">{fmtHours(result.summary.paidHours)}</span>
                  </div>
                  <p className="mt-1 text-xs text-mist">
                    Standard {fmtHours(result.summary.standardHours)} plus {fmtHours(result.summary.unpaidBreakHours)} unpaid break =
                    {' '}{fmtHours(result.summary.standardHours + result.summary.unpaidBreakHours)} on site.
                    Overtime and undertime follow the hours you actually worked.
                  </p>
                </div>
              </>
            ) : (
              <p className="mt-4 rounded-xl bg-white/5 border border-white/10 p-3 text-sm text-mist">
                Your time in is recorded. Come back and tap the button again — it will show <strong>Time Out</strong> when you finish your shift.
              </p>
            )}
          </section>
        )}

        {visibleRecords.length > 0 && (
          <section className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 sm:p-8">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-chalk">My recent attendance</h2>
              <button
                type="button"
                className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm text-mist transition-colors hover:bg-white/5 hover:text-chalk focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 focus-visible:ring-offset-ink-800 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => void viewRecords()}
                disabled={busy || !credentialsValid}
              >
                <RefreshCw size={14} /> Refresh
              </button>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-left text-xs text-mist">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 px-3">Time in</th>
                    <th className="py-2 px-3">Time out</th>
                    <th className="py-2 px-3 text-right">Paid hrs</th>
                    <th className="py-2 pl-3 text-right">OT / UT</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRecords.map((record) => {
                    const overtime = Number(record.overtimeHours ?? 0);
                    const standard = config?.standardHours ?? 8;
                    const paid = Number(record.totalHours ?? 0);
                    const undertime = Math.max(0, standard - paid);
                    return (
                      <tr key={record._id} className="border-b border-white/10">
                        <td className="py-2 pr-3">{new Date(record.workDate).toLocaleDateString('en-PH')}</td>
                        <td className="py-2 px-3">{record.timeIn ? new Date(record.timeIn).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                        <td className="py-2 px-3">{record.timeOut ? new Date(record.timeOut).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                        <td className="py-2 px-3 text-right">{fmtHours(paid)}</td>
                        <td className="py-2 pl-3 text-right">
                          {overtime > 0 ? `OT ${fmtHours(overtime)}` : undertime > 0 ? `UT ${fmtHours(undertime)}` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 sm:p-8">
          <h2 className="text-xl font-semibold text-chalk">Leave and attendance requests</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-mist">
            Send a request to your manager. Approval records a decision only; it does not change attendance records or paid hours.
          </p>
          {requestError && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{requestError}</p>}
          {requestNotice && <p role="status" className="mt-4 rounded-xl bg-green-500/10 p-3 text-sm text-green-300">{requestNotice}</p>}

          <form onSubmit={sendAttendanceRequest} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-mist" htmlFor="request-kind">Request type</label>
                <select id="request-kind" className="kiosk-input min-h-12 border-white/25" value={requestKind} onChange={(event) => setRequestKind(event.target.value as 'leave' | 'correction')}>
                  <option className="bg-ink-800 text-chalk" value="leave">Leave</option>
                  <option className="bg-ink-800 text-chalk" value="correction">Attendance correction</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-mist" htmlFor="request-pin">Confirm your 4-digit PIN</label>
                <input id="request-pin" className="kiosk-input min-h-12 border-white/25" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" value={requestPin} onChange={(event) => setRequestPin(event.target.value.replace(/\D/g, '').slice(0, 4))} required />
              </div>
              {requestKind === 'leave' ? (
                <>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-mist" htmlFor="leave-start-date">First day</label>
                    <input id="leave-start-date" className="kiosk-input min-h-12 border-white/25" type="date" value={leaveStartDate} onChange={(event) => setLeaveStartDate(event.target.value)} required />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-mist" htmlFor="leave-end-date">Last day</label>
                    <input id="leave-end-date" className="kiosk-input min-h-12 border-white/25" type="date" value={leaveEndDate} onChange={(event) => setLeaveEndDate(event.target.value)} required />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-mist" htmlFor="correction-date">Work date</label>
                    <input id="correction-date" className="kiosk-input min-h-12 border-white/25" type="date" value={correctionDate} onChange={(event) => setCorrectionDate(event.target.value)} required />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1.5 block text-sm font-semibold text-mist" htmlFor="correction-time-in">Correct time in</label>
                      <input id="correction-time-in" className="kiosk-input min-h-12 border-white/25" type="time" value={correctionTimeIn} onChange={(event) => setCorrectionTimeIn(event.target.value)} />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-semibold text-mist" htmlFor="correction-time-out">Correct time out</label>
                      <input id="correction-time-out" className="kiosk-input min-h-12 border-white/25" type="time" value={correctionTimeOut} onChange={(event) => setCorrectionTimeOut(event.target.value)} />
                    </div>
                  </div>
                </>
              )}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-mist" htmlFor="request-reason">Reason</label>
              <textarea id="request-reason" className="kiosk-input min-h-28 border-white/25" minLength={5} maxLength={500} value={requestReason} onChange={(event) => setRequestReason(event.target.value)} required />
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="submit" className="cta-primary min-h-12" disabled={requestBusy || !/^\d{4}$/.test(requestPin) || (requestKind === 'correction' && !correctionTimeIn && !correctionTimeOut)}>
                {requestBusy ? 'Sending…' : 'Send request'}
              </button>
              <button type="button" className="min-h-12 rounded-lg border border-white/20 px-4 py-2 text-sm font-medium text-chalk transition-colors hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 focus-visible:ring-offset-ink-800 disabled:cursor-not-allowed disabled:opacity-50" onClick={() => void loadMyRequests()} disabled={requestBusy || !/^\d{4}$/.test(requestPin)}>
                View my requests
              </button>
            </div>
          </form>

          {myRequests.length > 0 && (
            <div className="mt-5 space-y-2 border-t border-white/10 pt-4">
              <h3 className="font-semibold text-chalk">Your recent requests</h3>
              {myRequests.map((requestRow) => (
                <div key={requestRow._id} className="rounded-xl border border-white/10 bg-white/5 p-3 text-sm">
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-semibold text-chalk">{requestRow.kind === 'leave' ? 'Leave' : 'Attendance correction'}</span>
                    <span className={requestRow.status === 'Approved' ? 'text-green-300' : requestRow.status === 'Rejected' ? 'text-red-300' : 'text-amber-300'}>{requestRow.status}</span>
                  </div>
                  <p className="mt-1 text-mist">
                    {requestRow.kind === 'leave'
                      ? `${fmtRequestDate(requestRow.leaveStartDate)} – ${fmtRequestDate(requestRow.leaveEndDate)}`
                      : `${fmtRequestDate(requestRow.workDate)} · ${requestRow.requestedTimeIn ? `In ${requestRow.requestedTimeIn}` : ''}${requestRow.requestedTimeIn && requestRow.requestedTimeOut ? ' / ' : ''}${requestRow.requestedTimeOut ? `Out ${requestRow.requestedTimeOut}` : ''}`}
                  </p>
                  <p className="mt-1 text-mist">{requestRow.reason}</p>
                  {requestRow.reviewNote && <p className="mt-1 text-signal">Manager note: {requestRow.reviewNote}</p>}
                </div>
              ))}
            </div>
          )}
        </section>

        {showPinForm && (
          <section className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 sm:p-8">
            <h2 className="flex items-center gap-2 text-xl font-semibold text-chalk">
              <KeyRound size={18} /> Change my PIN
            </h2>
            <p className="mt-1 text-sm text-mist">Enter your current PIN and a new 4-digit PIN.</p>
            <form onSubmit={changePin} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-mist" htmlFor="current-pin">Current PIN</label>
                <input id="current-pin" className="kiosk-input min-h-12 border-white/25" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={currentPin} onChange={(event) => setCurrentPin(event.target.value.replace(/\D/g, '').slice(0, 4))} required />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-mist" htmlFor="new-pin">New PIN</label>
                <input id="new-pin" className="kiosk-input min-h-12 border-white/25" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={newPin} onChange={(event) => setNewPin(event.target.value.replace(/\D/g, '').slice(0, 4))} required />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-mist" htmlFor="confirm-pin">Confirm new PIN</label>
                <input id="confirm-pin" className="kiosk-input min-h-12 border-white/25" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={confirmPin} onChange={(event) => setConfirmPin(event.target.value.replace(/\D/g, '').slice(0, 4))} required />
              </div>
              <div className="sm:col-span-3">
                <button type="submit" className="cta-primary w-full sm:w-auto" disabled={busy || !credentialsValid}>Update PIN</button>
              </div>
            </form>
          </section>
        )}

        <p className="text-center text-sm leading-6 text-mist">
          Only your own attendance is shown here. Keep your PIN private and never share it with anyone.
        </p>
    </EmployeePortalShell>
  );
}
