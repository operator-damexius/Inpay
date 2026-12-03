'use client';

import { useEffect, useState } from 'react';
import { Play, RefreshCw, Trash2 } from 'lucide-react';

type Run = {
  _id: string;
  periodStart: string;
  periodEnd: string;
  status: string;
  datePaid?: string;
  approvedBy?: string;
  approvedAt?: string;
};

export default function PayrollPage() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(true);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [markingPaidId, setMarkingPaidId] = useState('');
  const [approvingId, setApprovingId] = useState('');
  const [creating, setCreating] = useState(false);
  const [computingId, setComputingId] = useState('');
  const [deletingId, setDeletingId] = useState('');

  useEffect(() => {
    fetch('/api/payroll/payroll-runs')
      .then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.error || 'Could not load payroll runs.');
        return data;
      })
      .then(setRuns)
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : 'Could not load payroll data.'))
      .finally(() => setLoading(false));
  }, []);

  const createRun = async () => {
    setError('');
    setNotice('');
    setCreating(true);
    try {
      const response = await fetch('/api/payroll/payroll-runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ periodStart: start, periodEnd: end }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(result?.error || 'Could not create payroll run.');
      }
      setRuns((current) => [result, ...current]);
      setStart('');
      setEnd('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not create payroll run.');
    } finally {
      setCreating(false);
    }
  };

  const compute = async (id: string, isRecompute = false) => {
    const message = isRecompute
      ? 'Recompute payroll for all employees in this period? Existing review details will be replaced.'
      : 'Compute payroll for all employees in this period?';
    if (!confirm(message)) return;
    setError('');
    setComputingId(id);
    try {
      const response = await fetch(`/api/payroll/payroll-runs/${id}/compute`, { method: 'POST' });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(result?.error || 'Could not compute payroll.');
      }
      location.reload();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not compute payroll.');
    } finally {
      setComputingId('');
    }
  };

  const markPaid = async (id: string) => {
    if (!confirm('Mark this payroll run as paid?')) return;
    setError('');
    setMarkingPaidId(id);
    try {
      const response = await fetch(`/api/payroll/payroll-runs/${id}/mark-paid`, {
        method: 'POST',
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(result?.error || 'Could not mark payroll run as paid.');
      }
      setRuns((current) => current.map((run) => run._id === id ? result : run));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not mark payroll run as paid.');
    } finally {
      setMarkingPaidId('');
    }
  };

  const approve = async (id: string) => {
    if (!confirm('Approve and lock this payroll run? Review the payslips first.')) return;
    setError('');
    setApprovingId(id);
    try {
      const response = await fetch(`/api/payroll/payroll-runs/${id}/approve`, { method: 'POST' });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || 'Could not approve payroll run.');
      setRuns((current) => current.map((run) => run._id === id ? result : run));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not approve payroll run.');
    } finally {
      setApprovingId('');
    }
  };

  const deleteRun = async (run: Run) => {
    const period = `${new Date(run.periodStart).toLocaleDateString()} — ${new Date(run.periodEnd).toLocaleDateString()}`;
    const confirmed = window.confirm(
      `Delete the payroll run for ${period}? Its generated payslips will be removed, and linked approved output tasks will be available for a new run. Attendance and employee records will not be affected. This cannot be undone.`
    );
    if (!confirmed) return;

    setError('');
    setNotice('');
    setDeletingId(run._id);
    try {
      const response = await fetch(`/api/payroll/payroll-runs/${run._id}`, { method: 'DELETE' });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || 'Could not delete payroll run.');
      setRuns((current) => current.filter((item) => item._id !== run._id));
      setNotice(`Deleted the payroll run for ${period}. You can now create a new run for this period.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not delete payroll run.');
    } finally {
      setDeletingId('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-white">Payroll Runs</h1>
      </div>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}

      <div className="bg-white rounded-lg shadow border border-gray-200 p-6">
        <h2 className="text-lg font-semibold mb-4">Create New Run</h2>
        <form onSubmit={(e) => { e.preventDefault(); createRun(); }} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="label">Period Start</label>
            <input className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
          </div>
          <div>
            <label className="label">Period End</label>
            <input className="input" type="date" value={end} onChange={(e) => setEnd(e.target.value)} required />
          </div>
          <div className="col-span-2 md:col-span-1">
            <button type="submit" className="btn-primary w-full" disabled={creating}>
              {creating ? 'Creating...' : 'Create Run'}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-lg shadow border border-gray-200">
        <h2 className="text-lg font-semibold p-4 border-b border-gray-200">Runs</h2>
        <p className="px-4 pt-3 text-sm text-gray-600">
          Open and unapproved runs can be deleted. Approved or paid runs are kept for payroll history.
        </p>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Period</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={3} className="text-gray-600 text-center py-8">Loading...</td></tr>
              ) : runs.length === 0 ? (
                <tr><td colSpan={3} className="text-gray-600 text-center py-8">No runs yet.</td></tr>
              ) : (
                runs.map((r) => (
                  <tr key={r._id}>
                    <td>
                      {new Date(r.periodStart).toLocaleDateString()} —{' '}
                      {new Date(r.periodEnd).toLocaleDateString()}
                    </td>
                    <td>
                      <span className={`badge ${
                        r.status === 'Paid' ? 'badge-ok' : r.status === 'Closed' || r.status === 'Review' ? 'badge-warn' : 'badge-bad'
                      }`}>{r.status === 'Review' ? 'Needs review' : r.status === 'Closed' ? 'Approved and locked' : r.status}</span>
                      {r.status === 'Paid' && r.datePaid && (
                        <p className="mt-1 text-xs text-gray-600">
                          {new Date(r.datePaid).toLocaleDateString()}
                        </p>
                      )}
                    </td>
                    <td className="text-right">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {r.status === 'Open' && (
                          <button
                            className="btn-ghost border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400 text-xs"
                            onClick={() => compute(r._id)}
                            disabled={computingId === r._id || deletingId !== ''}
                          >
                            <Play size={14} /> {computingId === r._id ? 'Computing...' : 'Compute'}
                          </button>
                        )}
                        {r.status === 'Closed' && (
                          <button
                            className="btn-ghost border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400 text-xs"
                            onClick={() => markPaid(r._id)}
                            disabled={markingPaidId === r._id || deletingId !== ''}
                          >
                            <RefreshCw size={14} /> Mark Paid
                          </button>
                        )}
                        {r.status === 'Review' && (
                          <>
                          <a
                            href={`/payroll/reports?run=${r._id}`}
                            className="btn-ghost border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400 text-xs"
                          >
                            Review payslips
                          </a>
                          <button
                            className="btn-ghost border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400 text-xs"
                            onClick={() => compute(r._id, true)}
                            disabled={computingId !== '' || approvingId !== '' || deletingId !== ''}
                          >
                            <Play size={14} /> {computingId === r._id ? 'Recomputing...' : 'Recompute'}
                          </button>
                          <button
                            className="btn-primary text-xs"
                            onClick={() => approve(r._id)}
                            disabled={approvingId === r._id || computingId !== '' || deletingId !== ''}
                          >
                            {approvingId === r._id ? 'Approving…' : 'Approve & lock'}
                          </button>
                          </>
                        )}
                        {(r.status === 'Closed' || r.status === 'Paid') && (
                          <a
                            href={`/payroll/reports?run=${r._id}`}
                            className="btn-ghost border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400 text-xs"
                          >
                            Payslips
                          </a>
                        )}
                        {(r.status === 'Open' || r.status === 'Review') && (
                          <button
                            className="btn-ghost border-red-300 bg-white text-red-700 hover:bg-red-50 focus:ring-red-400 text-xs"
                            onClick={() => deleteRun(r)}
                            disabled={deletingId !== '' || computingId !== ''}
                          >
                            <Trash2 size={14} /> {deletingId === r._id ? 'Deleting...' : 'Delete'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
