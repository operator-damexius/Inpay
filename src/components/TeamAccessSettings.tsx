'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';

type StaffAccount = {
  _id: string;
  username: string;
  role: 'payrollManager' | 'inventoryManager';
  isActive: boolean;
  createdAt: string;
};

type AuditEvent = {
  _id: string;
  actor: string;
  role: string;
  action: string;
  resource: string;
  createdAt: string;
};

export default function TeamAccessSettings() {
  const [accounts, setAccounts] = useState<StaffAccount[]>([]);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<StaffAccount['role']>('payrollManager');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadTeam = useCallback(async () => {
    try {
      const [teamResponse, auditResponse] = await Promise.all([
        fetch('/api/admin/team', { cache: 'no-store' }),
        fetch('/api/admin/audit', { cache: 'no-store' }),
      ]);
      const [teamData, auditData] = await Promise.all([
        teamResponse.json(),
        auditResponse.json(),
      ]);
      if (!teamResponse.ok) throw new Error(teamData.error || 'Could not load staff accounts.');
      if (!auditResponse.ok) throw new Error(auditData.error || 'Could not load the activity log.');
      setAccounts(teamData);
      setEvents(auditData);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load team access.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadTeam);
  }, [loadTeam]);

  const createAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/admin/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, role }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not create the account.');
      setAccounts((current) => [...current, result].sort((a, b) => a.username.localeCompare(b.username)));
      setUsername('');
      setPassword('');
      setMessage('Manager account created.');
      await loadTeam();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not create the account.');
    } finally {
      setSaving(false);
    }
  };

  const setAccountActive = async (account: StaffAccount) => {
    const nextActive = !account.isActive;
    if (!nextActive && !confirm(`Disable ${account.username}'s access?`)) return;
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/admin/team/${account._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not update the account.');
      setAccounts((current) => current.map((item) => item._id === account._id ? result : item));
      setMessage(nextActive ? 'Manager account enabled.' : 'Manager account disabled.');
      await loadTeam();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Could not update the account.');
    }
  };

  return (
    <section id="team-access" className="scroll-mt-32 space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <h2 className="font-display text-xl font-semibold tracking-tight text-ink-900">Team access and activity</h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-gray-600">
          Give managers separate accounts. Payroll and inventory access are restricted by role;
          employee PIN access remains limited to attendance and assigned tasks.
        </p>
      </div>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}

      <form onSubmit={createAccount} className="grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label" htmlFor="staff-username">Username</label>
          <input
            id="staff-username"
            className="input"
            autoComplete="off"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            minLength={3}
            maxLength={64}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="staff-password">Manager password</label>
          <input
            id="staff-password"
            className="input"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={4}
            maxLength={256}
            required
          />
          <p className="mt-1 text-xs text-gray-600">Use at least 4 characters.</p>
        </div>
        <div>
          <label className="label" htmlFor="staff-role">Role</label>
          <select
            id="staff-role"
            className="input"
            value={role}
            onChange={(event) => {
              const nextRole = event.target.value;
              if (nextRole === 'payrollManager' || nextRole === 'inventoryManager') {
                setRole(nextRole);
              }
            }}
          >
            <option value="payrollManager">Payroll manager</option>
            <option value="inventoryManager">Inventory manager</option>
          </select>
        </div>
        <div className="flex justify-end sm:col-span-2 lg:col-span-4">
          <button type="submit" className="btn-primary w-full sm:w-auto" disabled={saving}>
            {saving ? 'Creating…' : 'Create manager account'}
          </button>
        </div>
      </form>

      <div className="overflow-x-auto border-t border-slate-200 pt-4">
        <h3 className="mb-3 font-medium text-gray-900">Manager accounts</h3>
        <table className="table">
          <thead>
            <tr><th>Username</th><th>Role</th><th>Status</th><th className="text-right">Access</th></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} className="text-center text-gray-600">Loading accounts…</td></tr>
            ) : accounts.length === 0 ? (
              <tr><td colSpan={4} className="text-center text-gray-600">No manager accounts yet.</td></tr>
            ) : accounts.map((account) => (
              <tr key={account._id}>
                <td>{account.username}</td>
                <td>{account.role === 'payrollManager' ? 'Payroll manager' : 'Inventory manager'}</td>
                <td>
                  <span className={account.isActive
                    ? 'inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800'
                    : 'inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700'}
                  >
                    {account.isActive ? 'Active' : 'Disabled'}
                  </span>
                </td>
                <td className="text-right">
                  <button
                    type="button"
                    className="rounded px-2 py-1 text-sm font-medium text-Inpay-700 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-Inpay-500"
                    onClick={() => void setAccountActive(account)}
                  >
                    {account.isActive ? 'Disable' : 'Enable'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="overflow-x-auto border-t border-slate-200 pt-4">
        <h3 className="mb-3 font-medium text-gray-900">Recent sensitive changes</h3>
        <table className="table">
          <thead>
            <tr><th>Time</th><th>Person</th><th>Action</th><th>Area</th></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} className="text-center text-gray-600">Loading activity…</td></tr>
            ) : events.length === 0 ? (
              <tr><td colSpan={4} className="text-center text-gray-600">No logged changes yet.</td></tr>
            ) : events.map((event) => (
              <tr key={event._id}>
                <td className="whitespace-nowrap">{new Date(event.createdAt).toLocaleString()}</td>
                <td>{event.actor} ({event.role})</td>
                <td>{event.action}</td>
                <td className="max-w-sm break-words">{event.resource}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
