'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, LogOut, RefreshCw, Send } from 'lucide-react';
import EmployeePortalShell from '@/components/EmployeePortalShell';
import {
  EMPLOYEE_TASK_SESSION_MAX_AGE_SECONDS,
  EMPLOYEE_TASK_SESSION_REFRESH_INTERVAL_SECONDS,
  EMPLOYEE_TASK_SESSION_WARNING_SECONDS,
} from '@/lib/employee-task-session-policy';
import { useBusinessName } from '@/hooks/use-business-name';
import type { PointTaskPaymentType } from '@/lib/pay-methods';

type Employee = {
  _id: string;
  employeeNo: string;
  firstname: string;
  lastname: string;
};

type TaskStatus = 'Assigned' | 'Submitted' | 'Rejected' | 'Approved';

type PointTask = {
  _id: string;
  title: string;
  instructions?: string;
  paymentType: PointTaskPaymentType;
  points: number;
  fixedPay: number;
  unitRate: number;
  units?: number;
  status: TaskStatus;
  employeeNote?: string;
  reviewNote?: string;
  submittedAt?: string;
};

const taskStatusLabels: Record<TaskStatus, string> = {
  Assigned: 'Assigned',
  Submitted: 'Submitted',
  Rejected: 'Changes requested',
  Approved: 'Approved',
};

const taskStatusGuidance: Record<TaskStatus, string> = {
  Assigned: 'Ready to submit for review.',
  Submitted: 'Submitted and waiting for manager review.',
  Rejected: 'Update your submission, then send it for review again.',
  Approved: 'Approved. Earnings will be included in a future payroll run.',
};

const taskStatusStyles: Record<TaskStatus, string> = {
  Assigned: 'bg-signal/10 text-signal',
  Submitted: 'bg-amber-400/10 text-amber-200',
  Rejected: 'bg-red-400/10 text-red-200',
  Approved: 'bg-mint/10 text-mint',
};

async function responseError(response: Response, fallback: string) {
  const result: unknown = await response.json().catch(() => null);
  if (typeof result === 'object' && result !== null && 'error' in result && typeof result.error === 'string') {
    return result.error;
  }
  return fallback;
}

async function clearPreviousEmployeeTaskSession() {
  const response = await fetch('/api/employee/tasks/session', { method: 'DELETE' });
  if (!response.ok) {
    throw new Error(await responseError(response, 'Could not clear a previous task session.'));
  }
}

function isEmployee(value: unknown): value is Employee {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate._id === 'string' &&
    typeof candidate.employeeNo === 'string' &&
    typeof candidate.firstname === 'string' &&
    typeof candidate.lastname === 'string';
}

function isTaskList(value: unknown): value is PointTask[] {
  return Array.isArray(value) && value.every((item) => {
    if (typeof item !== 'object' || item === null) return false;
    const task = item as Record<string, unknown>;
    return typeof task._id === 'string' &&
      typeof task.title === 'string' &&
      typeof task.points === 'number' &&
      ['points', 'fixed', 'piece'].includes(String(task.paymentType)) &&
      typeof task.fixedPay === 'number' &&
      typeof task.unitRate === 'number' &&
      (task.units === undefined || typeof task.units === 'number') &&
      ['Assigned', 'Submitted', 'Rejected', 'Approved'].includes(String(task.status)) &&
      (task.instructions === undefined || typeof task.instructions === 'string') &&
      (task.employeeNote === undefined || typeof task.employeeNote === 'string') &&
      (task.reviewNote === undefined || typeof task.reviewNote === 'string') &&
      (task.submittedAt === undefined || typeof task.submittedAt === 'string');
  });
}

export default function EmployeeTasksPage() {
  const { businessName, error: businessNameError } = useBusinessName();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [tasks, setTasks] = useState<PointTask[]>([]);
  const [employeeNo, setEmployeeNo] = useState('');
  const [pin, setPin] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [submittedUnits, setSubmittedUnits] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [refreshingTasks, setRefreshingTasks] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState('');
  const [error, setError] = useState('');
  const [idleWarning, setIdleWarning] = useState(false);
  const resetIdleTimerRef = useRef<(() => void) | null>(null);
  const signOutInProgressRef = useRef(false);
  const sessionRefreshPromiseRef = useRef<Promise<void> | null>(null);

  const loadTasks = async () => {
    const response = await fetch('/api/employee/tasks', { cache: 'no-store' });
    if (!response.ok) throw new Error(await responseError(response, 'Could not load assigned tasks.'));
    const data: unknown = await response.json();
    if (!isTaskList(data)) throw new Error('Task data has an unexpected format.');
    setTasks(data);
  };

  const refreshTasks = async () => {
    setRefreshingTasks(true);
    setError('');
    try {
      await loadTasks();
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : 'Could not load assigned tasks.');
    } finally {
      setRefreshingTasks(false);
    }
  };

  const prepareSignIn = useCallback(async () => {
    try {
      await clearPreviousEmployeeTaskSession();
      setSessionReady(true);
      setError('');
    } catch {
      setError('Could not clear a previous task session. Check your connection and try again before signing in.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    clearPreviousEmployeeTaskSession()
      .then(() => {
        if (active) setSessionReady(true);
      })
      .catch(() => {
        if (active) {
          setError('Could not clear a previous task session. Check your connection and try again before signing in.');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!sessionReady) return;
    signOutInProgressRef.current = false;
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/employee/tasks/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeNo: employeeNo.trim(), pin }),
      });
      if (!response.ok) throw new Error(await responseError(response, 'Could not sign in.'));
      const result: unknown = await response.json();
      if (
        typeof result !== 'object' ||
        result === null ||
        !('employee' in result) ||
        !isEmployee(result.employee)
      ) {
        throw new Error('Sign-in response has an unexpected format.');
      }
      setEmployee(result.employee);
      setPin('');
      await loadTasks();
    } catch (signInError) {
      setEmployee(null);
      setError(signInError instanceof Error ? signInError.message : 'Could not sign in.');
    } finally {
      setLoading(false);
    }
  };

  const submitTask = async (task: PointTask) => {
    setBusyTaskId(task._id);
    setError('');
    try {
      const response = await fetch(`/api/employee/tasks/${task._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          note: notes[task._id] || '',
          ...(task.paymentType === 'piece' ? { units: Number(submittedUnits[task._id]) } : {}),
        }),
      });
      if (!response.ok) throw new Error(await responseError(response, 'Could not submit this task.'));
      await loadTasks();
      setNotes((current) => ({ ...current, [task._id]: '' }));
      setSubmittedUnits((current) => ({ ...current, [task._id]: '' }));
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not submit this task.');
    } finally {
      setBusyTaskId('');
    }
  };

  const clearEmployeeData = useCallback(() => {
    setEmployee(null);
    setTasks([]);
    setNotes({});
    setSubmittedUnits({});
    setEmployeeNo('');
    setPin('');
    setIdleWarning(false);
  }, []);

  const signOut = useCallback(async (reason: 'manual' | 'idle' | 'expired' = 'manual') => {
    signOutInProgressRef.current = true;
    if (reason === 'manual' && sessionRefreshPromiseRef.current) {
      await sessionRefreshPromiseRef.current;
    }
    setError('');
    try {
      const response = await fetch('/api/employee/tasks/session', { method: 'DELETE' });
      if (!response.ok) throw new Error(await responseError(response, 'Could not sign out.'));
    } catch (signOutError) {
      if (reason === 'manual') {
        signOutInProgressRef.current = false;
        setError(signOutError instanceof Error ? signOutError.message : 'Could not sign out.');
        return;
      }
      clearEmployeeData();
      setError('Your session ended, but this device could not confirm sign-out. Refresh the page before leaving it.');
      return;
    }
    clearEmployeeData();
    if (reason === 'idle') {
      setError(`You were signed out after ${EMPLOYEE_TASK_SESSION_MAX_AGE_SECONDS / 60} minutes of inactivity. Sign in again to continue.`);
    } else if (reason === 'expired') {
      setError('Your session expired. Sign in again to continue.');
    }
  }, [clearEmployeeData]);

  useEffect(() => {
    if (!employee) {
      resetIdleTimerRef.current = null;
      return;
    }

    const idleTimeoutMs = EMPLOYEE_TASK_SESSION_MAX_AGE_SECONDS * 1000;
    const warningMs = EMPLOYEE_TASK_SESSION_WARNING_SECONDS * 1000;
    const refreshIntervalMs = EMPLOYEE_TASK_SESSION_REFRESH_INTERVAL_SECONDS * 1000;
    let warningTimer: number;
    let logoutTimer: number;
    let lastRefreshAttemptAt = Date.now();
    let refreshInFlight = false;
    let active = true;

    const resetIdleTimer = () => {
      window.clearTimeout(warningTimer);
      window.clearTimeout(logoutTimer);
      setIdleWarning(false);
      warningTimer = window.setTimeout(() => setIdleWarning(true), idleTimeoutMs - warningMs);
      logoutTimer = window.setTimeout(() => {
        void signOut('idle');
      }, idleTimeoutMs);
    };

    const refreshSession = async () => {
      if (
        !active ||
        signOutInProgressRef.current ||
        refreshInFlight ||
        Date.now() - lastRefreshAttemptAt < refreshIntervalMs
      ) {
        return;
      }

      lastRefreshAttemptAt = Date.now();
      refreshInFlight = true;
      const refreshRequest = (async () => {
        try {
          const response = await fetch('/api/employee/tasks/session', { method: 'PATCH' });
          if (!response.ok) {
            if (response.status === 401) {
              void signOut('expired');
              return;
            }
            setError(await responseError(response, 'Could not refresh your sign-in session.'));
          }
        } catch {
          setError('Could not refresh your sign-in session. Check your connection.');
        }
      })();
      sessionRefreshPromiseRef.current = refreshRequest;
      try {
        await refreshRequest;
      } finally {
        if (sessionRefreshPromiseRef.current === refreshRequest) {
          sessionRefreshPromiseRef.current = null;
        }
        refreshInFlight = false;
      }
    };

    const onActivity = () => {
      resetIdleTimer();
      void refreshSession();
    };

    resetIdleTimerRef.current = resetIdleTimer;
    resetIdleTimer();
    window.addEventListener('pointerdown', onActivity);
    window.addEventListener('keydown', onActivity);
    window.addEventListener('touchstart', onActivity, { passive: true });
    window.addEventListener('wheel', onActivity, { passive: true });

    return () => {
      active = false;
      window.clearTimeout(warningTimer);
      window.clearTimeout(logoutTimer);
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('keydown', onActivity);
      window.removeEventListener('touchstart', onActivity);
      window.removeEventListener('wheel', onActivity);
      resetIdleTimerRef.current = null;
    };
  }, [employee, signOut]);

  const taskBusinessName = businessName && businessName.toLowerCase() !== 'inpay' ? businessName : 'Inpay';

  return (
    <EmployeePortalShell
      businessName={taskBusinessName}
      businessNameError={Boolean(businessNameError)}
      sectionLabel="Employee tasks"
      actionHref="/attendance"
      actionLabel="Attendance"
    >
        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-400/40 bg-red-950/40 p-3 text-sm text-red-200">
            <p>{error}</p>
            {!sessionReady && (
              <button
                type="button"
                className="btn-ghost min-h-11"
                onClick={() => {
                  setError('');
                  setSessionReady(false);
                  void prepareSignIn();
                }}
              >
                Try again
              </button>
            )}
          </div>
        )}
        {idleWarning && employee && (
          <div role="status" aria-live="polite" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300/40 bg-amber-400/10 p-3 text-sm text-amber-100">
            <p>
              You’ll be signed out in {EMPLOYEE_TASK_SESSION_WARNING_SECONDS / 60} minute
              {EMPLOYEE_TASK_SESSION_WARNING_SECONDS === 60 ? '' : 's'} due to inactivity.
            </p>
            <button
              type="button"
              className="btn-ghost min-h-11"
              onClick={() => resetIdleTimerRef.current?.()}
            >
              Keep working
            </button>
          </div>
        )}

        {!employee ? (
          <section className="w-full rounded-2xl border border-signal/20 bg-ink-800 p-6 shadow-2xl shadow-black/30 sm:p-8">
            <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">Sign in to view your tasks</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-mist">
              Use your employee ID and 4-digit Attendance PIN to access assigned work. Earnings enter payroll after manager approval.
            </p>
            <div role="group" aria-label="Task review flow" className="mt-6 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-signal/30 bg-signal/10 px-3 py-1.5 text-xs font-semibold text-signal">Assigned</span>
              <span aria-hidden="true" className="hidden text-mist/70 sm:inline">→</span>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-chalk">Submit</span>
              <span aria-hidden="true" className="hidden text-mist/70 sm:inline">→</span>
              <span className="rounded-full border border-amber-300/25 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-100">Review</span>
            </div>
            <form onSubmit={signIn} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-mist" htmlFor="task-employee-no">Employee ID</label>
                <p id="task-employee-no-help" className="mb-1.5 text-sm text-mist">For example, EMP-001.</p>
                <input
                  id="task-employee-no"
                  className="kiosk-input min-h-12 border-white/25 placeholder:text-mist/80"
                  value={employeeNo}
                  onChange={(event) => setEmployeeNo(event.target.value)}
                  maxLength={50}
                  placeholder="e.g. EMP-001"
                  autoComplete="username"
                  aria-describedby="task-employee-no-help"
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-mist" htmlFor="task-employee-pin">4-digit attendance PIN</label>
                <p id="task-employee-pin-help" className="mb-1.5 text-sm leading-5 text-mist">
                  Use your Attendance PIN. Need to change it? <Link className="text-mint underline underline-offset-2" href="/attendance">Open Attendance</Link>.
                </p>
                <input
                  id="task-employee-pin"
                  className="kiosk-input min-h-12 border-white/25"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]{4}"
                  maxLength={4}
                  value={pin}
                  onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))}
                  autoComplete="current-password"
                  aria-describedby="task-employee-pin-help"
                  required
                />
              </div>
              <button type="submit" className="btn-primary min-h-12 w-full" disabled={loading || !sessionReady}>
                {loading ? 'Signing in…' : sessionReady ? 'Sign in' : 'Preparing sign-in…'}
              </button>
            </form>
          </section>
        ) : (
          <>
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-ink-800/90 p-6 sm:p-8">
              <div>
                <p className="text-sm text-mist">Signed in as</p>
                <h1 className="font-display text-2xl font-semibold">
                  {employee.employeeNo} — {employee.firstname} {employee.lastname}
                </h1>
              </div>
              <button type="button" className="btn-ghost min-h-11" onClick={() => void signOut()}>
                <LogOut size={16} /> Sign out
              </button>
            </section>

            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-semibold">Your tasks</h2>
                <button
                  type="button"
                  className="btn-ghost min-h-11"
                  onClick={() => void refreshTasks()}
                  disabled={refreshingTasks || Boolean(busyTaskId)}
                >
                  <RefreshCw size={16} className={refreshingTasks ? 'animate-spin' : ''} aria-hidden="true" />
                  {refreshingTasks ? 'Refreshing…' : 'Refresh tasks'}
                </button>
              </div>
              {tasks.length === 0 ? (
                <p className="rounded-2xl border border-white/10 bg-ink-800/80 p-6 text-mist">
                  No tasks are assigned right now. If you expected a task, ask your manager. Refresh to check for new assignments.
                </p>
              ) : tasks.map((task) => (
                <article key={task._id} className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 sm:p-8">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="font-display text-lg font-semibold">{task.title}</h2>
                        {task.instructions && <p className="mt-1 text-sm text-mist">{task.instructions}</p>}
                      </div>
                      <div className="rounded-lg bg-white/5 px-3 py-2 text-right">
                      <p className="text-xs text-mist">
                        {task.paymentType === 'points' ? 'Points' : task.paymentType === 'fixed' ? 'Per task' : 'Per unit'}
                      </p>
                      <p className="font-semibold text-mint">
                        {task.paymentType === 'points'
                          ? task.points.toFixed(2)
                          : task.paymentType === 'fixed'
                            ? `₱${task.fixedPay.toFixed(2)}`
                            : `₱${task.unitRate.toFixed(2)}`}
                      </p>
                      {task.paymentType === 'piece' && task.units !== undefined && (
                        <p className="text-xs text-mist">{task.units.toFixed(2)} units submitted</p>
                      )}
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold ${taskStatusStyles[task.status]}`}>
                        {task.status === 'Approved' && <Check size={14} aria-hidden="true" />}
                        {taskStatusLabels[task.status]}
                      </span>
                      <p className="text-sm text-mist">{taskStatusGuidance[task.status]}</p>
                    </div>
                    {task.reviewNote && <p className="mt-2 text-sm text-amber-200">Manager note: {task.reviewNote}</p>}
                    {(task.status === 'Assigned' || task.status === 'Rejected') && (
                      <div className="mt-4 space-y-3">
                        {task.paymentType === 'piece' && (
                          <div>
                            <label className="mb-1.5 block text-sm text-mist" htmlFor={`task-units-${task._id}`}>
                              Completed quantity
                            </label>
                            <input
                              id={`task-units-${task._id}`}
                              className="kiosk-input min-h-12 border-white/25"
                              type="number"
                              min="0.01"
                              max="1000000"
                              step="0.01"
                              value={submittedUnits[task._id] ?? (task.units ? String(task.units) : '')}
                              onChange={(event) => setSubmittedUnits((current) => ({
                                ...current,
                                [task._id]: event.target.value,
                              }))}
                              required
                            />
                          </div>
                        )}
                        <label className="block text-sm text-mist" htmlFor={`task-note-${task._id}`}>
                          Completion note (optional)
                        </label>
                        <textarea
                          id={`task-note-${task._id}`}
                          className="kiosk-input min-h-28 border-white/25 placeholder:text-mist/80"
                          value={notes[task._id] || ''}
                          onChange={(event) => setNotes((current) => ({
                            ...current,
                            [task._id]: event.target.value,
                          }))}
                          maxLength={500}
                          placeholder="Add context for your manager (optional)"
                        />
                        <button
                          type="button"
                          className="btn-primary min-h-12"
                          onClick={() => void submitTask(task)}
                          disabled={busyTaskId === task._id}
                        >
                          <Send size={16} />
                          {busyTaskId === task._id
                            ? 'Submitting…'
                            : task.status === 'Rejected'
                              ? 'Resubmit for review'
                              : 'Submit for review'}
                        </button>
                      </div>
                    )}
                </article>
              ))}
            </section>
          </>
        )}
    </EmployeePortalShell>
  );
}
