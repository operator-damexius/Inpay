'use client';

import { useEffect, useState } from 'react';
import { FileDown, Plus, Trash2, Edit3, KeyRound } from 'lucide-react';
import { downloadDataSheetPdf } from '@/lib/datasheet-pdf';
import { employeeDataSheetSchema, type EmployeeDataSheetRow } from '@/lib/data-sheet-types';
import { getEmployeePayMethodLabel, type EmployeePayMethod } from '@/lib/pay-methods';

type Employee = EmployeeDataSheetRow;

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [attendanceEmployee, setAttendanceEmployee] = useState<Employee | null>(null);
  const [attendancePin, setAttendancePin] = useState('');
  const [savingAttendancePin, setSavingAttendancePin] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    employeeNo: '',
    firstname: '',
    lastname: '',
    shift: '1st',
    payMethod: 'time' as EmployeePayMethod,
    ratePerDay: '',
    hourlyRate: '',
    commissionRate: '',
    hybridBasePayMethod: 'time' as 'time' | 'hourly',
    dateHired: '',
    isActive: true,
  });

  const payRateSummary = (employee: Employee) => {
    switch (employee.payMethod ?? 'time') {
      case 'time':
        return `₱${employee.ratePerDay.toFixed(2)} / day`;
      case 'hourly':
        return `₱${(employee.hourlyRate ?? 0).toFixed(2)} / hour`;
      case 'commission':
        return `${(employee.commissionRate ?? 0).toFixed(2)}% of approved net sales`;
      case 'hybrid':
        return employee.hybridBasePayMethod === 'hourly'
          ? `₱${(employee.hourlyRate ?? 0).toFixed(2)} / hour + variable`
          : `₱${employee.ratePerDay.toFixed(2)} / day + variable`;
      case 'points':
      case 'task':
      case 'piece':
        return 'Manager-set task rates';
    }
  };

  useEffect(() => {
    fetch('/api/payroll/employees')
      .then((r) => r.json())
      .then((data: unknown) => { setEmployees(employeeDataSheetSchema.array().parse(data)); setLoading(false); })
      .catch((loadError) => {
        setError(loadError instanceof Error ? loadError.message : 'Could not load employees.');
        setLoading(false);
      });
  }, []);

  const downloadEmployees = () => {
    downloadDataSheetPdf<Employee>({
      title: 'Employee data sheet',
      subtitle: `${employees.length} employee records`,
      filename: 'inpay-employees.pdf',
      columns: [
        { header: 'Employee No.', value: (employee) => employee.employeeNo },
        { header: 'Name', value: (employee) => `${employee.firstname} ${employee.lastname}` },
        { header: 'Shift', value: (employee) => employee.shift },
        { header: 'Pay method', value: (employee) => getEmployeePayMethodLabel(employee.payMethod ?? 'time') },
        { header: 'Rate', value: payRateSummary },
        { header: 'Date hired', value: (employee) => employee.dateHired ? new Date(employee.dateHired).toLocaleDateString('en-PH') : '—' },
        { header: 'Active', value: (employee) => employee.isActive ? 'Yes' : 'No' },
      ],
      rows: employees,
    });
  };

  const saveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await fetch(editingId ? `/api/payroll/employees/${editingId}` : '/api/payroll/employees', {
      method: editingId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        ratePerDay: (
          form.payMethod === 'time' ||
          (form.payMethod === 'hybrid' && form.hybridBasePayMethod === 'time')
        ) ? Number(form.ratePerDay) : 0,
        hourlyRate: (
          form.payMethod === 'hourly' ||
          (form.payMethod === 'hybrid' && form.hybridBasePayMethod === 'hourly')
        ) ? Number(form.hourlyRate) : 0,
        commissionRate: Number(form.commissionRate) || 0,
        dateHired: form.dateHired || null,
      }),
    });
    const result = await res.json().catch(() => null);
    if (!res.ok) {
      setError(result?.error || 'Could not save employee.');
      return;
    }
    setEmployees((current) => editingId
      ? current.map((employee) => employee._id === result._id
        ? { ...result, hasAttendancePin: employee.hasAttendancePin }
        : employee)
      : [{ ...result, hasAttendancePin: false }, ...current]);
    setOpen(false);
    setEditingId('');
    setForm({ employeeNo: '', firstname: '', lastname: '', shift: '1st', payMethod: 'time', ratePerDay: '', hourlyRate: '', commissionRate: '', hybridBasePayMethod: 'time', dateHired: '', isActive: true });
  };

  const deleteEmployee = async (id: string) => {
    if (!confirm('Delete this employee?')) return;
    const response = await fetch(`/api/payroll/employees/${id}`, { method: 'DELETE' });
    if (!response.ok) {
      const result = await response.json().catch(() => null);
      setError(result?.error || 'Could not delete employee.');
      return;
    }
    setEmployees(employees.filter((e) => e._id !== id));
  };

  const saveAttendancePin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!attendanceEmployee) return;
    setError('');
    setSavingAttendancePin(true);
    try {
      const response = await fetch(`/api/admin/attendance/employees/${attendanceEmployee._id}/pin`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: attendancePin }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setError(result?.error || 'Could not save attendance PIN.');
        return;
      }
      setEmployees((current) => current.map((employee) =>
        employee._id === attendanceEmployee._id
          ? { ...employee, hasAttendancePin: true }
          : employee
      ));
      setAttendanceEmployee(null);
      setAttendancePin('');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save attendance PIN.');
    } finally {
      setSavingAttendancePin(false);
    }
  };

  const removeAttendancePin = async (employee: Employee) => {
    if (!confirm(`Remove the attendance PIN for ${employee.firstname} ${employee.lastname}?`)) return;
    setError('');
    try {
      const response = await fetch(`/api/admin/attendance/employees/${employee._id}/pin`, {
        method: 'DELETE',
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setError(result?.error || 'Could not remove attendance PIN.');
        return;
      }
      setEmployees((current) => current.map((currentEmployee) =>
        currentEmployee._id === employee._id
          ? { ...currentEmployee, hasAttendancePin: false }
          : currentEmployee
      ));
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'Could not remove attendance PIN.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-white">Employees</h1>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-ghost border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400"
            onClick={downloadEmployees}
            disabled={!employees.length}
          >
            <FileDown size={17} /> Download PDF
          </button>
          <button
            className="btn-primary"
            onClick={() => {
              setEditingId('');
              setError('');
              setForm({ employeeNo: '', firstname: '', lastname: '', shift: '1st', payMethod: 'time', ratePerDay: '', hourlyRate: '', commissionRate: '', hybridBasePayMethod: 'time', dateHired: '', isActive: true });
              setOpen(true);
            }}
          >
            <Plus size={18} /> Add Employee
          </button>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="text-white">Loading...</p>
      ) : employees.length === 0 ? (
        <p className="text-white">No employees yet.</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Employee No.</th>
              <th>Name</th>
              <th>Shift</th>
              <th>Pay method</th>
              <th className="text-right">Rate</th>
              <th>Active</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((e) => (
              <tr key={e._id}>
                <td>{e.employeeNo}</td>
                <td>{e.firstname} {e.lastname}</td>
                <td>{e.shift}</td>
                <td>{getEmployeePayMethodLabel(e.payMethod ?? 'time')}</td>
                <td className="text-right">{payRateSummary(e)}</td>
                <td>
                  <span className={`badge ${e.isActive ? 'badge-ok' : 'badge-bad'}`}>
                    {e.isActive ? 'Yes' : 'No'}
                  </span>
                </td>
                <td className="text-right">
                  <button
                    className="text-Inpay-600 hover:text-Inpay-700"
                    title="Edit"
                    aria-label={`Edit ${e.firstname} ${e.lastname}`}
                    onClick={() => {
                      setEditingId(e._id);
                      setError('');
                      setForm({
                        employeeNo: e.employeeNo,
                        firstname: e.firstname,
                        lastname: e.lastname,
                        shift: e.shift,
                        payMethod: e.payMethod ?? 'time',
                        ratePerDay: String(e.ratePerDay),
                        hourlyRate: String(e.hourlyRate ?? 0),
                        commissionRate: String(e.commissionRate ?? 0),
                        hybridBasePayMethod: e.hybridBasePayMethod ?? 'time',
                        dateHired: e.dateHired ? e.dateHired.slice(0, 10) : '',
                        isActive: e.isActive,
                      });
                      setOpen(true);
                    }}
                  >
                    <Edit3 size={16} />
                  </button>{' '}
                  <button
                    className={e.hasAttendancePin ? 'text-green-700 hover:text-green-800' : 'text-Inpay-600 hover:text-Inpay-700'}
                    title={e.hasAttendancePin ? 'Change attendance PIN' : 'Set attendance PIN'}
                    aria-label={`${e.hasAttendancePin ? 'Change' : 'Set'} attendance PIN for ${e.firstname} ${e.lastname}`}
                    onClick={() => {
                      setError('');
                      setAttendancePin('');
                      setAttendanceEmployee(e);
                    }}
                  >
                    <KeyRound size={16} />
                  </button>{' '}
                  <button
                    className="text-red-600 hover:text-red-700 ml-2"
                    title="Delete"
                    onClick={() => deleteEmployee(e._id)}
                  >
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div
        className={`fixed inset-0 z-50 flex items-center justify-center ${
          open ? '' : 'hidden'
        }`}
      >
        <div className="fixed inset-0 bg-black bg-opacity-50" onClick={() => setOpen(false)} />
        <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md relative">
          <h2 className="text-lg font-bold mb-4">{editingId ? 'Edit Employee' : 'Add Employee'}</h2>
          <form onSubmit={saveEmployee} className="space-y-3">
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <div>
              <label className="label">Employee No.</label>
              <input
                className="input"
                name="employeeNo"
                value={form.employeeNo}
                onChange={(e) => setForm({ ...form, employeeNo: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">First Name</label>
                <input
                  className="input"
                  name="firstname"
                  value={form.firstname}
                  onChange={(e) => setForm({ ...form, firstname: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="label">Last Name</label>
                <input
                  className="input"
                  name="lastname"
                  value={form.lastname}
                  onChange={(e) => setForm({ ...form, lastname: e.target.value })}
                  required
                />
              </div>
            </div>
            <div>
              <label className="label">Shift</label>
              <select
                className="input"
                value={form.shift}
                onChange={(e) => setForm({ ...form, shift: e.target.value })}
              >
                <option>1st</option>
                <option>2nd</option>
                <option>3rd</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="employee-pay-method">Pay method</label>
              <select
                id="employee-pay-method"
                className="input"
                value={form.payMethod}
                onChange={(event) => setForm({ ...form, payMethod: event.target.value as EmployeePayMethod })}
              >
                <option value="time">Daily rate (prorated)</option>
                <option value="hourly">Direct hourly</option>
                <option value="points">Output points</option>
                <option value="task">Fixed per task</option>
                <option value="piece">Piece-rate</option>
                <option value="commission">Commission</option>
                <option value="hybrid">Hybrid base + variable</option>
              </select>
            </div>
            {form.payMethod === 'hybrid' && (
              <div>
                <label className="label" htmlFor="employee-hybrid-base">Hybrid base pay</label>
                <select
                  id="employee-hybrid-base"
                  className="input"
                  value={form.hybridBasePayMethod}
                  onChange={(event) => setForm({
                    ...form,
                    hybridBasePayMethod: event.target.value as 'time' | 'hourly',
                  })}
                >
                  <option value="time">Daily rate (prorated)</option>
                  <option value="hourly">Direct hourly</option>
                </select>
              </div>
            )}
            {(form.payMethod === 'time' ||
              (form.payMethod === 'hybrid' && form.hybridBasePayMethod === 'time')) && (
              <div>
                <label className="label" htmlFor="employee-rate-per-day">Daily rate</label>
                <input
                  id="employee-rate-per-day"
                  className="input"
                  type="number"
                  min="0.01"
                  step="0.01"
                  name="ratePerDay"
                  value={form.ratePerDay}
                  onChange={(e) => setForm({ ...form, ratePerDay: e.target.value })}
                  required
                />
              </div>
            )}
            {(form.payMethod === 'hourly' ||
              (form.payMethod === 'hybrid' && form.hybridBasePayMethod === 'hourly')) && (
              <div>
                <label className="label" htmlFor="employee-hourly-rate">Hourly rate</label>
                <input
                  id="employee-hourly-rate"
                  className="input"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.hourlyRate}
                  onChange={(event) => setForm({ ...form, hourlyRate: event.target.value })}
                  required
                />
              </div>
            )}
            {(form.payMethod === 'commission' || form.payMethod === 'hybrid') && (
              <div>
                <label className="label" htmlFor="employee-commission-rate">
                  Commission percentage{form.payMethod === 'hybrid' ? ' (optional)' : ''}
                </label>
                <input
                  id="employee-commission-rate"
                  className="input"
                  type="number"
                  min={form.payMethod === 'commission' ? '0.01' : '0'}
                  max="100"
                  step="0.01"
                  value={form.commissionRate}
                  onChange={(event) => setForm({ ...form, commissionRate: event.target.value })}
                  required={form.payMethod === 'commission'}
                />
              </div>
            )}
            {form.payMethod === 'points' && (
              <p className="rounded border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
                Pay is based on approved task points. Set the cash value per point in Settings.
              </p>
            )}
            {(form.payMethod === 'task' || form.payMethod === 'piece') && (
              <p className="rounded border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
                Managers set task amounts or unit rates. Piece-rate employees submit completed quantities for approval.
              </p>
            )}
            {form.payMethod === 'commission' && (
              <p className="rounded border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
                Commission is calculated from approved net sales entered in the Sales ledger.
              </p>
            )}
            {form.payMethod === 'hybrid' && (
              <p className="rounded border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
                Hybrid combines the selected attendance-based base with approved task, piece-rate, and commission earnings.
              </p>
            )}
            <div>
              <label className="label">Date Hired</label>
              <input
                className="input"
                type="date"
                value={form.dateHired}
                onChange={(e) => setForm({ ...form, dateHired: e.target.value })}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              Active employee
            </label>
            <div className="flex justify-end gap-2 pt-4">
              <button
                type="button"
                className="btn-ghost border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400"
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                {editingId ? 'Update Employee' : 'Save Employee'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {attendanceEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="fixed inset-0 bg-black bg-opacity-50" onClick={() => setAttendanceEmployee(null)} />
          <div className="relative w-full max-w-sm rounded-lg bg-white p-6 shadow-xl">
            <h2 className="mb-2 text-lg font-bold">Attendance PIN</h2>
            <p className="mb-4 text-sm text-gray-700">
              {attendanceEmployee.firstname} {attendanceEmployee.lastname} ({attendanceEmployee.employeeNo})
            </p>
            <form onSubmit={saveAttendancePin} className="space-y-3">
              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
              <div>
                <label className="label" htmlFor="attendance-pin">4-digit PIN</label>
                <input
                  id="attendance-pin"
                  className="input"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  pattern="[0-9]{4}"
                  maxLength={4}
                  value={attendancePin}
                  onChange={(event) => setAttendancePin(event.target.value.replace(/\D/g, '').slice(0, 4))}
                  required
                />
              </div>
              <div className="flex justify-between gap-2 pt-2">
                {attendanceEmployee.hasAttendancePin ? (
                  <button
                    type="button"
                    className="btn-ghost border-gray-300 bg-white text-red-700 hover:bg-gray-100 focus:ring-gray-400"
                    onClick={() => {
                      void removeAttendancePin(attendanceEmployee);
                      setAttendanceEmployee(null);
                    }}
                  >
                    Remove PIN
                  </button>
                ) : <span />}
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn-ghost border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400"
                    onClick={() => setAttendanceEmployee(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary" disabled={savingAttendancePin || attendancePin.length !== 4}>
                    {savingAttendancePin ? 'Saving...' : 'Save PIN'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
