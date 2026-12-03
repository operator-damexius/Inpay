'use client';

import { FormEvent, useEffect, useState } from 'react';

type Schedule = {
  enabled: boolean;
  cadence: 'daily' | 'weekly';
  day: number;
  retention: number;
  lastRunAt: string | null;
  cronConfigured: boolean;
};

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function BackupScheduleSettings() {
  const [schedule, setSchedule] = useState<Schedule>({
    enabled: false,
    cadence: 'daily',
    day: 1,
    retention: 14,
    lastRunAt: null,
    cronConfigured: false,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/backup-schedule', { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not load backup settings.');
        return result;
      })
      .then((result) => { if (active) setSchedule(result); })
      .catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load backup settings.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/admin/backup-schedule', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(schedule),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save backup settings.');
      setSchedule(result);
      setMessage('Backup schedule saved.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save backup settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 border-t border-gray-200 pt-4">
      <div>
        <h3 className="font-medium text-gray-900">Scheduled backups</h3>
        <p className="mt-1 text-sm text-gray-600">
          Vercel checks this schedule daily at 2:00 AM Manila time. Add a <code>CRON_SECRET</code>
          environment variable in Vercel to authorize the scheduled job. Weekly backup days use
          the business timezone.
        </p>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {message && <p role="status" className="text-sm text-green-700">{message}</p>}
      {!loading && !error && !schedule.cronConfigured && (
        <p role="alert" className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          Scheduled backups cannot run until <code>CRON_SECRET</code> is set in the Vercel environment.
        </p>
      )}
      {loading ? (
        <p className="text-sm text-gray-600">Loading backup schedule…</p>
      ) : (
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex items-center gap-2 text-sm font-medium text-gray-700 sm:col-span-2">
            <input
              type="checkbox"
              checked={schedule.enabled}
              onChange={(event) => setSchedule({ ...schedule, enabled: event.target.checked })}
            />
            Enable scheduled backups
          </label>
          <div>
            <label className="label" htmlFor="backup-cadence">Frequency</label>
            <select
              id="backup-cadence"
              className="input"
              value={schedule.cadence}
              onChange={(event) => setSchedule({
                ...schedule,
                cadence: event.target.value === 'weekly' ? 'weekly' : 'daily',
              })}
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </select>
          </div>
          {schedule.cadence === 'weekly' && (
            <div>
              <label className="label" htmlFor="backup-day">Backup day</label>
              <select
                id="backup-day"
                className="input"
                value={schedule.day}
                onChange={(event) => setSchedule({ ...schedule, day: Number(event.target.value) })}
              >
                {weekdays.map((day, index) => <option key={day} value={index}>{day}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="label" htmlFor="backup-retention">Keep scheduled backups</label>
            <select
              id="backup-retention"
              className="input"
              value={schedule.retention}
              onChange={(event) => setSchedule({ ...schedule, retention: Number(event.target.value) })}
            >
              {[7, 14, 30, 50].map((count) => <option key={count} value={count}>{count} backups</option>)}
            </select>
          </div>
          <div className="flex items-end">
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save backup schedule'}
            </button>
          </div>
          <p className="text-sm text-gray-600 sm:col-span-2 lg:col-span-4">
            {schedule.lastRunAt
              ? `Last scheduled backup: ${new Date(schedule.lastRunAt).toLocaleString()}`
              : 'No scheduled backup has run yet.'}
          </p>
        </form>
      )}
    </div>
  );
}
