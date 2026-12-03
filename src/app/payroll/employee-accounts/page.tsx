'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2, Edit3, Save, Wallet } from 'lucide-react';

type Account = {
  _id: string;
  employee: string;
  employeeNo: string;
  firstname: string;
  lastname: string;
  balance: number;
  isActive: boolean;
};

type Employee = {
  _id: string;
  employeeNo: string;
  firstname: string;
  lastname: string;
};

export default function EmployeeAccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>('');
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    employeeId: '', employeeNo: '', firstname: '', lastname: '', balance: '', isActive: true,
  });
  const [editForm, setEditForm] = useState({
    _id: '', employeeId: '', employeeNo: '', firstname: '', lastname: '', balance: '', isActive: true,
  });

  useEffect(() => {
    Promise.all([
      fetch('/api/employee-accounts').then((r) => r.json()),
      fetch('/api/payroll/employees').then((r) => r.json()),
    ]).then(([accs, emps]) => {
      setAccounts(accs);
      setEmployees(emps);
      setLoading(false);
    });
  }, []);

  const addAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const response = await fetch('/api/employee-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || 'Could not create employee account.');
      setAccounts((current) => [result, ...current]);
      setOpen(false);
      setForm({ employeeId: '', employeeNo: '', firstname: '', lastname: '', balance: '', isActive: true });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not create employee account.');
    }
  };

  const updateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const response = await fetch(`/api/employee-accounts/${editingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          balance: editForm.balance,
          isActive: editForm.isActive,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || 'Could not update employee account.');
      setAccounts((current) => current.map((account) => account._id === result._id ? result : account));
      setEditOpen(false);
      setEditingId('');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not update employee account.');
    }
  };

  const deleteAccount = async (id: string) => {
    if (!confirm('Delete this employee account?')) return;
    setError('');
    try {
      const response = await fetch(`/api/employee-accounts/${id}`, { method: 'DELETE' });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || 'Could not delete employee account.');
      setAccounts((current) => current.filter((account) => account._id !== id));
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Could not delete employee account.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="font-display text-2xl font-bold text-chalk">Employee Accounts</h1>
        <button className="btn-primary" onClick={() => setOpen(true)}>
          <Wallet size={18} /> Add Account
        </button>
      </div>
      <p className="text-sm text-mist">
        An employee is the worker record used for attendance and payroll. An employee account tracks a separate balance
        owed to or by that worker; it is not a login account and does not currently change payroll net pay. Account
        identity details come from the linked employee record. Positive balances are owed to the employee; negative
        balances are owed by the employee.
      </p>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="text-mist">Loading...</p>
      ) : accounts.length === 0 ? (
        <p className="text-mist">No employee accounts yet.</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Employee No.</th>
              <th>Name</th>
              <th className="text-right">Balance</th>
              <th>Active</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((a) => (
              <tr key={a._id}>
                <td>{a.employeeNo}</td>
                <td>{a.firstname} {a.lastname}</td>
                <td className={`text-right ${a.balance >= 0 ? 'text-green-600' : 'text-red-600'} font-medium`}>
                  ₱{a.balance.toFixed(2)}
                </td>
                <td>
                  <span className={`badge ${a.isActive ? 'badge-ok' : 'badge-bad'}`}>
                    {a.isActive ? 'Yes' : 'No'}
                  </span>
                </td>
                <td className="text-right">
                  <button
                    className="text-Inpay-600 hover:text-Inpay-700 mr-2"
                    title="Edit"
                    onClick={() => {
                      setEditingId(a._id);
                      setEditForm({
                        _id: a._id,
                        employeeId: a.employee,
                        employeeNo: a.employeeNo,
                        firstname: a.firstname,
                        lastname: a.lastname,
                        balance: a.balance.toString(),
                        isActive: a.isActive,
                      });
                      setEditOpen(true);
                    }}
                  >
                    <Edit3 size={16} />
                  </button>{' '}
                  <button
                    className="text-red-600 hover:text-red-700"
                    title="Delete"
                    onClick={() => deleteAccount(a._id)}
                  >
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className={`fixed inset-0 z-50 flex items-center justify-center ${open ? '' : 'hidden'}`}>
        <div className="fixed inset-0 bg-black bg-opacity-50" onClick={() => setOpen(false)} />
        <div className="relative w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
          <h2 className="mb-4 text-lg font-bold text-gray-900">Add Employee Account</h2>
          <form onSubmit={addAccount} className="space-y-3">
            <div>
              <label className="label">Employee</label>
              <select
                className="input"
                name="employeeId"
                value={form.employeeId}
                onChange={(event) => {
                  const employee = employees.find((candidate) => candidate._id === event.target.value);
                  setForm({
                    ...form,
                    employeeId: employee?._id || '',
                    employeeNo: employee?.employeeNo || '',
                    firstname: employee?.firstname || '',
                    lastname: employee?.lastname || '',
                  });
                }}
                required
              >
                <option value="">— Select employee —</option>
                {employees.map((e) => (
                  <option key={e._id} value={e._id}>
                    {e.employeeNo} - {e.firstname} {e.lastname}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">First Name</label>
                <input
                  className="input"
                  name="firstname"
                  value={form.firstname}
                  readOnly
                />
              </div>
              <div>
                <label className="label">Last Name</label>
                <input
                  className="input"
                  name="lastname"
                  value={form.lastname}
                  readOnly
                />
              </div>
            </div>
            <div>
              <label className="label">Employee No.</label>
              <input
                className="input"
                name="employeeNo"
                value={form.employeeNo}
                readOnly
              />
            </div>
            <div>
              <label className="label">Opening Balance</label>
              <input
                className="input"
                type="number"
                step="0.01"
                name="balance"
                value={form.balance}
                onChange={(e) => setForm({ ...form, balance: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <button
                type="button"
                className="btn-ghost border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400"
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                <Save size={16} /> Save Account
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className={`fixed inset-0 z-50 flex items-center justify-center ${editOpen ? '' : 'hidden'}`}>
        <div className="fixed inset-0 bg-black bg-opacity-50" onClick={() => setEditOpen(false)} />
        <div className="relative w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
          <h2 className="mb-4 text-lg font-bold text-gray-900">Edit Employee Account</h2>
          <form onSubmit={updateAccount} className="space-y-3">
            <input type="hidden" name="_id" value={editingId} />
            <div>
              <label className="label">Employee No.</label>
              <input
                className="input"
                name="employeeNo"
                value={editForm.employeeNo}
                readOnly
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">First Name</label>
                <input
                  className="input"
                  name="firstname"
                  value={editForm.firstname}
                  readOnly
                />
              </div>
              <div>
                <label className="label">Last Name</label>
                <input
                  className="input"
                  name="lastname"
                  value={editForm.lastname}
                  readOnly
                />
              </div>
            </div>
            <div>
              <label className="label">Balance</label>
              <input
                className="input"
                type="number"
                step="0.01"
                name="balance"
                value={editForm.balance}
                onChange={(e) => setEditForm({ ...editForm, balance: e.target.value })}
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                name="isActive"
                checked={editForm.isActive}
                onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
              />
              <label className="text-sm text-gray-700">Active</label>
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <button
                type="button"
                className="btn-ghost border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400"
                onClick={() => setEditOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                <Save size={16} /> Update Account
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
