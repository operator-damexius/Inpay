'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Check, Plus, RotateCcw, X } from 'lucide-react';
import {
  EMPLOYEE_PAY_METHODS,
  POINT_TASK_PAYMENT_TYPES,
  getEmployeePayMethodLabel,
  supportsTaskPayment,
  type EmployeePayMethod,
  type PointTaskPaymentType,
} from '@/lib/pay-methods';

type Employee = {
  _id: string;
  employeeNo: string;
  firstname: string;
  lastname: string;
  payMethod: EmployeePayMethod;
  isActive: boolean;
};

type EmployeeSummary = Pick<Employee, '_id' | 'employeeNo' | 'firstname' | 'lastname'>;
type TaskStatus = 'Assigned' | 'Submitted' | 'Rejected' | 'Approved';

type PointTask = {
  _id: string;
  employee: EmployeeSummary | null;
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
  reviewedAt?: string;
  createdAt: string;
};

const isEmployee = (value: unknown): value is Employee =>
  typeof value === 'object' &&
  value !== null &&
  '_id' in value &&
  typeof value._id === 'string' &&
  'employeeNo' in value &&
  typeof value.employeeNo === 'string' &&
  'firstname' in value &&
  typeof value.firstname === 'string' &&
  'lastname' in value &&
  typeof value.lastname === 'string' &&
  'payMethod' in value &&
  typeof value.payMethod === 'string' &&
  (EMPLOYEE_PAY_METHODS as readonly string[]).includes(value.payMethod) &&
  'isActive' in value &&
  typeof value.isActive === 'boolean';

const isEmployeeSummary = (value: unknown): value is EmployeeSummary =>
  typeof value === 'object' &&
  value !== null &&
  '_id' in value &&
  typeof value._id === 'string' &&
  'employeeNo' in value &&
  typeof value.employeeNo === 'string' &&
  'firstname' in value &&
  typeof value.firstname === 'string' &&
  'lastname' in value &&
  typeof value.lastname === 'string';

const isPointTask = (value: unknown): value is PointTask => {
  if (typeof value !== 'object' || value === null) return false;
  const task = value as Record<string, unknown>;
  return typeof task._id === 'string' &&
    (task.employee === null || isEmployeeSummary(task.employee)) &&
    typeof task.title === 'string' &&
    typeof task.points === 'number' &&
    typeof task.paymentType === 'string' &&
    (POINT_TASK_PAYMENT_TYPES as readonly string[]).includes(task.paymentType) &&
    typeof task.fixedPay === 'number' &&
    typeof task.unitRate === 'number' &&
    (task.units === undefined || typeof task.units === 'number') &&
    ['Assigned', 'Submitted', 'Rejected', 'Approved'].includes(String(task.status)) &&
    typeof task.createdAt === 'string' &&
    (task.instructions === undefined || typeof task.instructions === 'string') &&
    (task.employeeNote === undefined || typeof task.employeeNote === 'string') &&
    (task.reviewNote === undefined || typeof task.reviewNote === 'string') &&
    (task.submittedAt === undefined || typeof task.submittedAt === 'string') &&
    (task.reviewedAt === undefined || typeof task.reviewedAt === 'string');
};

async function responseError(response: Response, fallback: string) {
  const result: unknown = await response.json().catch(() => null);
  if (typeof result === 'object' && result !== null && 'error' in result && typeof result.error === 'string') {
    return result.error;
  }
  return fallback;
}

async function fetchPointTaskData() {
  const [employeeResponse, taskResponse] = await Promise.all([
    fetch('/api/payroll/employees', { cache: 'no-store' }),
    fetch('/api/payroll/tasks', { cache: 'no-store' }),
  ]);
  if (!employeeResponse.ok) throw new Error(await responseError(employeeResponse, 'Could not load employees.'));
  if (!taskResponse.ok) throw new Error(await responseError(taskResponse, 'Could not load tasks.'));
  const employeeData: unknown = await employeeResponse.json();
  const taskData: unknown = await taskResponse.json();
  if (!Array.isArray(employeeData) || !employeeData.every(isEmployee)) {
    throw new Error('Employee data has an unexpected format.');
  }
  if (!Array.isArray(taskData) || !taskData.every(isPointTask)) {
    throw new Error('Task data has an unexpected format.');
  }
  return { employees: employeeData, tasks: taskData };
}

export default function PointTasksPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [tasks, setTasks] = useState<PointTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actingId, setActingId] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    employeeId: '',
    title: '',
    instructions: '',
    paymentType: 'points' as PointTaskPaymentType,
    points: '',
    fixedPay: '',
    unitRate: '',
  });
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPointTaskData();
      setEmployees(data.employees);
      setTasks(data.tasks);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load output tasks.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchPointTaskData()
      .then((data) => {
        if (active) {
          setEmployees(data.employees);
          setTasks(data.tasks);
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load output tasks.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const assignTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const response = await fetch('/api/payroll/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          points: Number(form.points),
          fixedPay: Number(form.fixedPay),
          unitRate: Number(form.unitRate),
        }),
      });
      if (!response.ok) throw new Error(await responseError(response, 'Could not assign task.'));
      const taskData: unknown = await response.json();
      if (!isPointTask(taskData)) throw new Error('The saved task has an unexpected format.');
      setTasks((current) => [taskData, ...current]);
      setForm({ employeeId: '', title: '', instructions: '', paymentType: 'points', points: '', fixedPay: '', unitRate: '' });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not assign task.');
    } finally {
      setSaving(false);
    }
  };

  const reviewTask = async (task: PointTask, action: 'approve' | 'reject') => {
    setError('');
    setActingId(task._id);
    try {
      const response = await fetch(`/api/payroll/tasks/${task._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reviewNote: reviewNotes[task._id] || '' }),
      });
      if (!response.ok) throw new Error(await responseError(response, 'Could not review task.'));
      const updated: unknown = await response.json();
      if (!isPointTask(updated)) throw new Error('The reviewed task has an unexpected format.');
      setTasks((current) => current.map((candidate) => candidate._id === task._id ? updated : candidate));
      setReviewNotes((current) => ({ ...current, [task._id]: '' }));
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : 'Could not review task.');
    } finally {
      setActingId('');
    }
  };

  const eligibleEmployees = employees.filter((employee) =>
    employee.isActive && supportsTaskPayment(employee.payMethod, form.paymentType)
  );
  const taskReward = (task: PointTask) => {
    if (task.paymentType === 'points') return `${task.points.toFixed(2)} points`;
    if (task.paymentType === 'fixed') return `₱${task.fixedPay.toFixed(2)} per task`;
    return `₱${task.unitRate.toFixed(2)} per unit`;
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-2xl font-bold text-chalk">Paid tasks</h1>
        <p className="mt-1 text-sm text-mist">
          Set task or unit rates, review submissions, and approve completed work for payroll.
        </p>
      </header>

      {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <section className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-xl">
        <h2 className="font-display text-lg font-semibold text-chalk">Assign paid work</h2>
        {eligibleEmployees.length === 0 ? (
          <p className="mt-3 text-sm text-mist">Add an active employee who supports this payment type first.</p>
        ) : (
          <form onSubmit={assignTask} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="label text-chalk" htmlFor="point-task-payment-type">Payment type</label>
              <select
                id="point-task-payment-type"
                className="input"
                value={form.paymentType}
                onChange={(event) => {
                  const paymentType = event.target.value as PointTaskPaymentType;
                  const employeeId = employees.some((employee) =>
                    employee._id === form.employeeId &&
                    employee.isActive &&
                    supportsTaskPayment(employee.payMethod, paymentType)
                  ) ? form.employeeId : '';
                  setForm({ ...form, paymentType, employeeId });
                }}
              >
                <option value="points">Output points</option>
                <option value="fixed">Fixed per task</option>
                <option value="piece">Piece-rate</option>
              </select>
            </div>
            <div>
              <label className="label text-chalk" htmlFor="point-task-employee">Employee</label>
              <select
                id="point-task-employee"
                className="input"
                value={form.employeeId}
                onChange={(event) => setForm({ ...form, employeeId: event.target.value })}
                required
              >
                <option value="">Choose an employee</option>
                {eligibleEmployees.map((employee) => (
                  <option key={employee._id} value={employee._id}>
                    {employee.employeeNo} — {employee.firstname} {employee.lastname} ({getEmployeePayMethodLabel(employee.payMethod)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label text-chalk" htmlFor="point-task-title">Task</label>
              <input
                id="point-task-title"
                className="input"
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                maxLength={160}
                required
              />
            </div>
            {form.paymentType === 'points' ? (
              <div>
                <label className="label text-chalk" htmlFor="point-task-points">Points</label>
                <input
                  id="point-task-points"
                  className="input"
                  type="number"
                  min="0.01"
                  max="1000000"
                  step="0.01"
                  value={form.points}
                  onChange={(event) => setForm({ ...form, points: event.target.value })}
                  required
                />
              </div>
            ) : form.paymentType === 'fixed' ? (
              <div>
                <label className="label text-chalk" htmlFor="point-task-fixed-pay">Amount per task</label>
                <input
                  id="point-task-fixed-pay"
                  className="input"
                  type="number"
                  min="0.01"
                  max="100000000"
                  step="0.01"
                  value={form.fixedPay}
                  onChange={(event) => setForm({ ...form, fixedPay: event.target.value })}
                  required
                />
              </div>
            ) : (
              <div>
                <label className="label text-chalk" htmlFor="point-task-unit-rate">Rate per unit</label>
                <input
                  id="point-task-unit-rate"
                  className="input"
                  type="number"
                  min="0.01"
                  max="100000000"
                  step="0.01"
                  value={form.unitRate}
                  onChange={(event) => setForm({ ...form, unitRate: event.target.value })}
                  required
                />
              </div>
            )}
            <div>
              <label className="label text-chalk" htmlFor="point-task-instructions">Instructions (optional)</label>
              <input
                id="point-task-instructions"
                className="input"
                value={form.instructions}
                onChange={(event) => setForm({ ...form, instructions: event.target.value })}
                maxLength={1000}
              />
            </div>
            <div className="md:col-span-2">
              <button type="submit" className="btn-primary" disabled={saving}>
                <Plus size={16} /> {saving ? 'Assigning…' : 'Assign task'}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-ink-800/90 shadow-xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="font-display text-lg font-semibold text-chalk">Assigned work</h2>
          <button type="button" className="btn-ghost" onClick={() => void loadData()} disabled={loading}>
            <RotateCcw size={15} /> Refresh
          </button>
        </div>
        {loading ? (
          <p className="p-6 text-mist">Loading tasks…</p>
        ) : tasks.length === 0 ? (
          <p className="p-6 text-mist">No tasks assigned yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Task</th>
                  <th className="text-right">Rate / units</th>
                  <th>Status</th>
                  <th>Submission / review</th>
                  <th>Review</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => (
                  <tr key={task._id}>
                    <td>{task.employee ? `${task.employee.employeeNo} — ${task.employee.firstname} ${task.employee.lastname}` : 'Employee unavailable'}</td>
                    <td>
                      <strong>{task.title}</strong>
                      {task.instructions && <p className="mt-1 max-w-xs text-xs text-gray-600">{task.instructions}</p>}
                    </td>
                    <td className="text-right">
                      {taskReward(task)}
                      {task.paymentType === 'piece' && task.units !== undefined && (
                        <p className="text-xs text-gray-600">{task.units.toFixed(2)} units submitted</p>
                      )}
                    </td>
                    <td>{task.status}</td>
                    <td className="max-w-xs text-sm">
                      {task.employeeNote && <p>Employee: {task.employeeNote}</p>}
                      {task.reviewNote && <p className="mt-1 text-amber-800">Review: {task.reviewNote}</p>}
                      {task.submittedAt && <p className="mt-1 text-xs text-gray-600">{new Date(task.submittedAt).toLocaleString()}</p>}
                    </td>
                    <td>
                      {task.status === 'Submitted' ? (
                        <div className="min-w-52 space-y-2">
                          <label className="sr-only" htmlFor={`review-note-${task._id}`}>Review note</label>
                          <input
                            id={`review-note-${task._id}`}
                            className="input"
                            value={reviewNotes[task._id] || ''}
                            onChange={(event) => setReviewNotes((current) => ({
                              ...current,
                              [task._id]: event.target.value,
                            }))}
                            maxLength={500}
                            placeholder="Optional note"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              className="btn-primary"
                              onClick={() => void reviewTask(task, 'approve')}
                              disabled={actingId === task._id}
                              aria-label={`Approve ${task.title}`}
                            >
                              <Check size={15} /> Approve
                            </button>
                            <button
                              type="button"
                              className="btn-ghost border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400"
                              onClick={() => void reviewTask(task, 'reject')}
                              disabled={actingId === task._id}
                              aria-label={`Return ${task.title} for revision`}
                            >
                              <X size={15} /> Return
                            </button>
                          </div>
                        </div>
                      ) : task.status === 'Approved' ? (
                        <span className="text-green-700">Ready for payroll</span>
                      ) : task.status === 'Rejected' ? (
                        <span className="text-amber-800">Returned to employee</span>
                      ) : (
                        <span className="text-gray-600">Awaiting submission</span>
                      )}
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
