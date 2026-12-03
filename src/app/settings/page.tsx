'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import Navbar from '@/components/Navbar';
import TeamAccessSettings from '@/components/TeamAccessSettings';
import BackupScheduleSettings from '@/components/BackupScheduleSettings';
import { normalizePayrollSettings, type PayrollSettings } from '@/lib/payroll-settings';
import { THIRD_PARTY_LICENSES } from '@/lib/third-party-licenses.generated';
import { BUSINESS_NAME_UPDATED_EVENT } from '@/hooks/use-business-name';

type Settings = {
  businessName: string;
  businessAddress: string;
  businessPhone: string;
  businessEmail: string;
  fiscalYearStartMonth: number;
  fiscalYearStartDay: number;
  currency: 'PHP';
  timezone: string;
} & PayrollSettings;

type RecoveryBackup = {
  id: string;
  filename: string;
  uploadDate: string;
  length: number;
  purpose?: string;
};

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const payrollContributions = [
  {
    name: 'SSS',
    enabledKey: 'payrollSssEnabled',
    employeeRateKey: 'payrollSssRate',
    employerRateKey: 'payrollSssEmployerRate',
    minimumBaseKey: 'payrollSssMonthlyMinimumBase',
    maximumBaseKey: 'payrollSssMonthlyMaximumBase',
    basisKey: 'payrollSssBasis',
  },
  {
    name: 'PhilHealth',
    enabledKey: 'payrollPhilHealthEnabled',
    employeeRateKey: 'payrollPhilHealthRate',
    employerRateKey: 'payrollPhilHealthEmployerRate',
    minimumBaseKey: 'payrollPhilHealthMonthlyMinimumBase',
    maximumBaseKey: 'payrollPhilHealthMonthlyMaximumBase',
    basisKey: 'payrollPhilHealthBasis',
  },
  {
    name: 'Pag-IBIG',
    enabledKey: 'payrollPagIbigEnabled',
    employeeRateKey: 'payrollPagIbigRate',
    employerRateKey: 'payrollPagIbigEmployerRate',
    minimumBaseKey: 'payrollPagIbigMonthlyMinimumBase',
    maximumBaseKey: 'payrollPagIbigMonthlyMaximumBase',
    basisKey: 'payrollPagIbigBasis',
  },
] as const;

export default function SettingsPage() {
  const router = useRouter();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [savedSettings, setSavedSettings] = useState<Settings | null>(null);
  const [adminUsername, setAdminUsername] = useState('');
  const [accountPasswordsVisible, setAccountPasswordsVisible] = useState(false);
  const [licenseSearch, setLicenseSearch] = useState('');
  const [accountForm, setAccountForm] = useState({
    currentPassword: '',
    username: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [accountSaving, setAccountSaving] = useState(false);
  const [accountError, setAccountError] = useState('');
  const [accountMessage, setAccountMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const updatePayrollSetting = <K extends keyof PayrollSettings>(
    key: K,
    value: PayrollSettings[K]
  ) => {
    setSettings((current) => current ? { ...current, [key]: value } : current);
  };
  const [backups, setBackups] = useState<RecoveryBackup[]>([]);
  const [backupError, setBackupError] = useState('');
  const [operation, setOperation] = useState('');
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restoreConfirmation, setRestoreConfirmation] = useState('');
  const [resetConfirmation, setResetConfirmation] = useState('');
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinSubmitting, setPinSubmitting] = useState(false);
  const [pinVerified, setPinVerified] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [pinChangeForm, setPinChangeForm] = useState({
    currentPin: '',
    newPin: '',
    confirmPin: '',
  });
  const [pinChangeSaving, setPinChangeSaving] = useState(false);
  const [pinChangeError, setPinChangeError] = useState('');
  const [pinChangeMessage, setPinChangeMessage] = useState('');

  useEffect(() => {
    let active = true;
    const checkAdminSession = async () => {
      try {
        const sessionResponse = await fetch('/api/admin/session');
        const session = await sessionResponse.json();
        if (session.databaseReady === false && session.error) {
          throw new Error(session.error);
        }
        if (!session.configured) {
          throw new Error('Admin login is not configured. Set ADMIN_SESSION_SECRET and, for initial setup, ADMIN_USERNAME and ADMIN_PASSWORD in the server environment.');
        }
        if (!session.authenticated) {
          router.replace('/admin/login');
          return;
        }
        if (session.role !== 'systemAdmin') {
          router.replace(session.role === 'inventoryManager' ? '/inventory' : '/payroll');
          return;
        }
        if (active) setAuthReady(true);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load settings.');
      } finally {
        if (active) setLoading(false);
      }
    };

    void checkAdminSession();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!authReady || !pinVerified) return;
    let active = true;
    const loadSettings = async () => {
      setLoading(true);
      try {
        const [response, accountResponse] = await Promise.all([
          fetch('/api/admin/settings'),
          fetch('/api/admin/account'),
        ]);
        const [result, accountResult] = await Promise.all([
          response.json(),
          accountResponse.json(),
        ]);
        if (!response.ok) throw new Error(result.error || 'Could not load settings.');
        if (!accountResponse.ok) throw new Error(accountResult.error || 'Could not load system account.');
        const normalizedSettings = { ...result, ...normalizePayrollSettings(result) };
        if (active) {
          setSettings(normalizedSettings);
          setSavedSettings(normalizedSettings);
        }
        if (active) {
          setAdminUsername(accountResult.username);
          setAccountForm((current) => ({ ...current, username: accountResult.username }));
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load settings.');
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadSettings();
    return () => {
      active = false;
    };
  }, [authReady, pinVerified]);

  const refreshBackups = async () => {
    const response = await fetch('/api/admin/database/backups');
    const result = await response.json();
    if (!response.ok || !Array.isArray(result)) {
      throw new Error(result.error || 'Could not load recovery backups.');
    }
    setBackups(result);
  };

  const settingsReady = settings !== null;
  const hasUnsavedChanges = settings !== null
    && savedSettings !== null
    && JSON.stringify(settings) !== JSON.stringify(savedSettings);
  const normalizedLicenseSearch = licenseSearch.trim().toLowerCase();
  const filteredLicenses = THIRD_PARTY_LICENSES.filter(({ name, license }) =>
    `${name} ${license}`.toLowerCase().includes(normalizedLicenseSearch)
  );

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [hasUnsavedChanges]);

  useEffect(() => {
    if (!settingsReady) return;
    let active = true;
    void (async () => {
      try {
        await refreshBackups();
      } catch (loadError) {
        if (active) {
          setBackupError(loadError instanceof Error ? loadError.message : 'Could not load recovery backups.');
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [settingsReady]);

  const updateSettings = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!settings) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save settings.');
      const saved = { ...result, ...normalizePayrollSettings(result) };
      const businessNameChanged = savedSettings?.businessName !== saved.businessName;
      setSettings(saved);
      setSavedSettings(saved);
      setMessage('Settings saved.');
      if (businessNameChanged) window.dispatchEvent(new Event(BUSINESS_NAME_UPDATED_EVENT));
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const updateSystemAccount = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (accountForm.newPassword !== accountForm.confirmPassword) {
      setAccountError('New password and confirmation do not match.');
      return;
    }
    setAccountSaving(true);
    setAccountError('');
    setAccountMessage('');
    try {
      const response = await fetch('/api/admin/account', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: accountForm.currentPassword,
          username: accountForm.username,
          newPassword: accountForm.newPassword,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not update system account.');
      setAdminUsername(result.username);
      setAccountForm({
        currentPassword: '',
        username: result.username,
        newPassword: '',
        confirmPassword: '',
      });
      setAccountMessage('System account updated. Other admin sessions were signed out.');
    } catch (saveError) {
      setAccountError(saveError instanceof Error ? saveError.message : 'Could not update system account.');
    } finally {
      setAccountSaving(false);
    }
  };

  const verifySettingsPin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!/^\d{4}$/.test(pin)) {
      setPinError('Enter your 4-digit Settings PIN.');
      return;
    }
    setPinSubmitting(true);
    setPinError('');
    try {
      const response = await fetch('/api/admin/settings-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', pin }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not verify the Settings PIN.');
      setPin('');
      setLoading(true);
      setPinVerified(true);
    } catch (verifyError) {
      setPinError(verifyError instanceof Error ? verifyError.message : 'Could not verify the Settings PIN.');
    } finally {
      setPinSubmitting(false);
    }
  };

  const changeSettingsPin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!/^\d{4}$/.test(pinChangeForm.currentPin) || !/^\d{4}$/.test(pinChangeForm.newPin)) {
      setPinChangeError('Current and new PINs must each be 4 digits.');
      return;
    }
    if (pinChangeForm.newPin !== pinChangeForm.confirmPin) {
      setPinChangeError('New PIN and confirmation do not match.');
      return;
    }
    setPinChangeSaving(true);
    setPinChangeError('');
    setPinChangeMessage('');
    try {
      const response = await fetch('/api/admin/settings-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'change',
          currentPin: pinChangeForm.currentPin,
          newPin: pinChangeForm.newPin,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not update the Settings PIN.');
      setPinChangeForm({ currentPin: '', newPin: '', confirmPin: '' });
      setPinChangeMessage('Settings PIN updated.');
    } catch (changeError) {
      setPinChangeError(changeError instanceof Error ? changeError.message : 'Could not update the Settings PIN.');
    } finally {
      setPinChangeSaving(false);
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
      router.replace('/');
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : 'Could not sign out.');
    }
  };

  const importBackup = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!restoreFile) {
      setBackupError('Choose a backup file to restore.');
      return;
    }
    setOperation('restore');
    setBackupError('');
    setMessage('');
    try {
      const formData = new FormData();
      formData.set('backup', restoreFile);
      formData.set('confirmation', restoreConfirmation);
      const response = await fetch('/api/admin/database/import', { method: 'POST', body: formData });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Restore failed.');
      setMessage(`Restore complete. A recovery backup was saved as ${result.recoveryBackup.filename}.`);
      setRestoreFile(null);
      setRestoreConfirmation('');
      await refreshBackups();
      const settingsResponse = await fetch('/api/admin/settings');
      const restoredSettings = await settingsResponse.json();
      if (!settingsResponse.ok) throw new Error(restoredSettings.error || 'Restore completed but settings could not be reloaded.');
      setSettings({ ...restoredSettings, ...normalizePayrollSettings(restoredSettings) });
    } catch (restoreError) {
      setBackupError(restoreError instanceof Error ? restoreError.message : 'Restore failed.');
    } finally {
      setOperation('');
    }
  };

  const resetBusinessData = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (resetConfirmation !== 'RESET ALL BUSINESS DATA') {
      setBackupError('Type RESET ALL BUSINESS DATA exactly to continue.');
      return;
    }
    if (!window.confirm('This will clear business records after saving a recovery backup. Continue?')) return;
    setOperation('reset');
    setBackupError('');
    setMessage('');
    try {
      const response = await fetch('/api/admin/database/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation: resetConfirmation }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Reset failed.');
      setMessage(`Business data cleared. Settings were preserved. Recovery backup: ${result.recoveryBackup.filename}.`);
      setResetConfirmation('');
      await refreshBackups();
    } catch (resetError) {
      setBackupError(resetError instanceof Error ? resetError.message : 'Reset failed.');
    } finally {
      setOperation('');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar showSettingsSections />
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <p className="text-gray-700">Loading settings...</p>
        </main>
      </div>
    );
  }

  if (authReady && !pinVerified) {
    return (
      <main className="min-h-screen bg-ink-900">
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink-900/80 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-pin-title"
            className="w-full max-w-sm rounded-2xl border border-white/10 bg-ink-800 p-6 shadow-2xl"
          >
            <h1 id="settings-pin-title" className="text-xl font-semibold text-chalk">
              Enter Settings PIN
            </h1>
            <p className="mt-2 text-sm text-mist">
              If this is your first time, use the default PIN 0000. You can change it in Settings.
            </p>
            <form onSubmit={verifySettingsPin} className="mt-5 space-y-4">
              <div>
                <label htmlFor="settings-pin" className="mb-1 block text-sm font-medium text-mist">
                  4-digit PIN
                </label>
                <input
                  id="settings-pin"
                  className="input"
                  type="password"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{4}"
                  maxLength={4}
                  value={pin}
                  onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))}
                  autoFocus
                  required
                />
              </div>
              {pinError && <p role="alert" className="text-sm text-red-300">{pinError}</p>}
              <button type="submit" className="cta-primary w-full" disabled={pinSubmitting || pin.length !== 4}>
                {pinSubmitting ? 'Checking PIN...' : 'Unlock Settings'}
              </button>
              <button type="button" className="btn-ghost w-full justify-center" onClick={() => router.replace('/dashboard')}>
                Return to Dashboard
              </button>
            </form>
          </section>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar showSettingsSections />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <header className="relative flex flex-col gap-4 overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="absolute inset-y-0 left-0 w-1 bg-signal" aria-hidden="true" />
          <div className="pl-2">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink-900">Settings</h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-600">
              Set the rules and access controls that keep Inpay running for your team.
            </p>
          </div>
          <button
            type="button"
            className="btn-ghost self-start border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400 sm:self-center"
            onClick={logout}
          >
            Admin logout
          </button>
        </header>

        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {message && <p role="status" className="text-sm text-green-700">{message}</p>}

        {settings && (
          <section id="pay-method-setup" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.5fr)]">
              <div className="flex flex-col items-start justify-between gap-5 bg-ink-800 p-6 text-chalk sm:p-7">
                <div>
                  <h2 className="font-display text-xl font-semibold">Pay method setup</h2>
                  <p className="mt-2 max-w-md text-sm leading-6 text-mist">
                    Choose prorated daily, direct hourly, points, fixed-task, piece-rate, commission, or hybrid pay. Set rates per employee; shared point value and payroll rules are below.
                  </p>
                </div>
                <Link
                  href="/payroll/employees"
                  className="btn-primary min-h-11"
                >
                  Manage employees
                </Link>
              </div>
              <div className="divide-y divide-slate-200">
                <article className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
                  <div>
                    <h3 className="font-semibold text-ink-900">Task and piece rates</h3>
                    <p className="mt-1 max-w-xl text-sm leading-5 text-gray-600">
                      Set task amounts or unit rates, then review submissions and quantities before payroll.
                    </p>
                  </div>
                  <Link
                    href="/payroll/tasks"
                    className="btn-ghost shrink-0 border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400"
                  >
                    Paid tasks
                  </Link>
                </article>
                <article className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
                  <div>
                    <h3 className="font-semibold text-ink-900">Commission sales</h3>
                    <p className="mt-1 max-w-xl text-sm leading-5 text-gray-600">
                      Record net sales for commission or hybrid employees and approve them before computing payroll.
                    </p>
                  </div>
                  <Link
                    href="/payroll/commission-sales"
                    className="btn-ghost shrink-0 border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400"
                  >
                    Sales ledger
                  </Link>
                </article>
              </div>
            </div>
          </section>
        )}

        {settings && (
          <form onSubmit={updateSettings} className="grid items-start gap-6 xl:grid-cols-2">
            {hasUnsavedChanges && (
              <div
                role="status"
                aria-live="polite"
                className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-lg border border-cyan-200 bg-white p-4 shadow-lg sm:flex-row sm:items-center sm:justify-between xl:col-span-2"
              >
                <p className="text-sm font-medium text-gray-800">You have unsaved settings changes.</p>
                <button type="submit" className="btn-primary shrink-0" disabled={saving}>
                  {saving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            )}
            <section id="business-settings" className="scroll-mt-32 space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 xl:col-span-2">
              <h2 className="font-display text-xl font-semibold tracking-tight text-ink-900">Business details</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="label" htmlFor="business-name">Business name</label>
                <input
                  id="business-name"
                  className="input"
                  value={settings.businessName}
                  onChange={(event) => setSettings({ ...settings, businessName: event.target.value })}
                  maxLength={250}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="business-phone">Phone</label>
                <input
                  id="business-phone"
                  className="input"
                  value={settings.businessPhone}
                  onChange={(event) => setSettings({ ...settings, businessPhone: event.target.value })}
                  maxLength={250}
                />
              </div>
              <div>
                <label className="label" htmlFor="business-email">Email</label>
                <input
                  id="business-email"
                  className="input"
                  type="email"
                  value={settings.businessEmail}
                  onChange={(event) => setSettings({ ...settings, businessEmail: event.target.value })}
                  maxLength={250}
                />
              </div>
              <div>
                <label className="label" htmlFor="business-address">Address</label>
                <input
                  id="business-address"
                  className="input"
                  value={settings.businessAddress}
                  onChange={(event) => setSettings({ ...settings, businessAddress: event.target.value })}
                  maxLength={250}
                />
              </div>
            </div>
          </section>

          <section id="fiscal-settings" className="scroll-mt-32 space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 xl:col-span-2">
            <h2 className="font-display text-xl font-semibold tracking-tight text-ink-900">Fiscal and regional settings</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="label" htmlFor="fiscal-month">Fiscal year starts</label>
                <select
                  id="fiscal-month"
                  className="input"
                  value={settings.fiscalYearStartMonth}
                  onChange={(event) => setSettings({
                    ...settings,
                    fiscalYearStartMonth: Number(event.target.value),
                  })}
                >
                  {MONTHS.map((month, index) => (
                    <option key={month} value={index + 1}>{month}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="fiscal-day">Start day</label>
                <input
                  id="fiscal-day"
                  className="input"
                  type="number"
                  min={1}
                  max={31}
                  value={settings.fiscalYearStartDay}
                  onChange={(event) => setSettings({
                    ...settings,
                    fiscalYearStartDay: Number(event.target.value),
                  })}
                  required
                />
              </div>
              <div>
                <span className="label">Currency / timezone</span>
                <p className="pt-2 text-sm text-gray-600">{settings.currency} · {settings.timezone}</p>
              </div>
            </div>
          </section>

          <section id="payroll-settings" className="scroll-mt-32 space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 xl:col-span-2">
            <div>
              <h2 className="font-display text-xl font-semibold tracking-tight text-ink-900">Payroll calculations</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-gray-600">
                These settings apply when an open payroll run is computed. Closed and paid runs are not recalculated.
                Contribution rates are configurable, not official agency rate tables. Confirm current rates and bases
                before processing payroll.
              </p>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="label" htmlFor="payroll-hours-per-day">Standard work hours per day</label>
                  <input
                    id="payroll-hours-per-day"
                    className="input"
                    type="number"
                    min={0.1}
                    max={24}
                    step="0.1"
                    value={settings.payrollHoursPerDay}
                    onChange={(event) => setSettings({
                      ...settings,
                      payrollHoursPerDay: Number(event.target.value),
                    })}
                    required
                  />
                </div>
                <div>
                  <label className="label" htmlFor="payroll-unpaid-break-hours">Unpaid break (hours)</label>
                  <input
                    id="payroll-unpaid-break-hours"
                    className="input"
                    type="number"
                    min={0}
                    max={4}
                    step="0.25"
                    value={settings.payrollUnpaidBreakHours}
                    onChange={(event) => setSettings({
                      ...settings,
                      payrollUnpaidBreakHours: Number(event.target.value),
                    })}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:p-5">
                  <h3 className="font-display font-semibold text-ink-900">Overtime pay</h3>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                    <input
                      type="checkbox"
                      checked={settings.payrollOvertimeEnabled}
                      onChange={(event) => setSettings({
                        ...settings,
                        payrollOvertimeEnabled: event.target.checked,
                      })}
                    />
                    Apply overtime premium
                  </label>
                    <p className="text-xs leading-5 text-gray-600">
                      When off, only standard hours per workday are paid. Overtime is recorded but unpaid.
                    </p>
                  <div>
                    <label className="label" htmlFor="payroll-overtime-multiplier">Overtime multiplier</label>
                    <input
                      id="payroll-overtime-multiplier"
                      className="input"
                      type="number"
                      min={1}
                      max={10}
                      step="0.01"
                      value={settings.payrollOvertimeMultiplier}
                      onChange={(event) => setSettings({
                        ...settings,
                        payrollOvertimeMultiplier: Number(event.target.value),
                      })}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:p-5">
                  <h3 className="font-display font-semibold text-ink-900">13th-month accrual</h3>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                    <input
                      type="checkbox"
                      checked={settings.payrollThirteenthEnabled}
                      onChange={(event) => updatePayrollSetting('payrollThirteenthEnabled', event.target.checked)}
                    />
                    Accrue 13th-month pay separately
                  </label>
                  <div>
                    <label className="label" htmlFor="payroll-thirteenth-rate">Accrual percentage of basic and approved variable earnings</label>
                    <input
                      id="payroll-thirteenth-rate"
                      className="input"
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={settings.payrollThirteenthRate * 100}
                      onChange={(event) => updatePayrollSetting(
                        'payrollThirteenthRate',
                        Number(event.target.value) / 100
                      )}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 sm:p-5">
                <label className="label" htmlFor="payroll-point-value">Cash value per point (PHP)</label>
                <input
                  id="payroll-point-value"
                  className="input max-w-sm"
                  type="number"
                  min={0}
                  max={1000000}
                  step="0.01"
                  value={settings.payrollPointValue}
                  onChange={(event) => updatePayrollSetting('payrollPointValue', Number(event.target.value))}
                  required
                />
                <p className="mt-1 text-xs text-gray-600">
                  Point-based payroll cannot be computed until this is set above zero.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
                {payrollContributions.map((program) => (
                  <section key={program.name} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:p-5">
                    <label className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                      <input
                        type="checkbox"
                        checked={settings[program.enabledKey]}
                        onChange={(event) => updatePayrollSetting(program.enabledKey, event.target.checked)}
                      />
                      Calculate {program.name}
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="label" htmlFor={`${program.name}-employee-rate`}>Employee share (%)</label>
                        <input
                          id={`${program.name}-employee-rate`}
                          className="input"
                          type="number"
                          min={0}
                          max={100}
                          step="0.01"
                          value={settings[program.employeeRateKey] * 100}
                          onChange={(event) => updatePayrollSetting(
                            program.employeeRateKey,
                            Number(event.target.value) / 100
                          )}
                          required
                        />
                      </div>
                      <div>
                        <label className="label" htmlFor={`${program.name}-employer-rate`}>Employer share (%)</label>
                        <input
                          id={`${program.name}-employer-rate`}
                          className="input"
                          type="number"
                          min={0}
                          max={100}
                          step="0.01"
                          value={settings[program.employerRateKey] * 100}
                          onChange={(event) => updatePayrollSetting(
                            program.employerRateKey,
                            Number(event.target.value) / 100
                          )}
                          required
                        />
                      </div>
                    </div>
                    <div>
                      <label className="label" htmlFor={`${program.name}-basis`}>Contribution basis</label>
                      <select
                        id={`${program.name}-basis`}
                        className="input"
                        value={settings[program.basisKey]}
                        onChange={(event) => updatePayrollSetting(
                          program.basisKey,
                          event.target.value as 'grossPay' | 'basicPay'
                        )}
                      >
                        <option value="grossPay">Gross pay, including overtime</option>
                        <option value="basicPay">Basic pay and approved variable earnings, excluding overtime</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="label" htmlFor={`${program.name}-minimum`}>Monthly base floor (PHP)</label>
                        <input
                          id={`${program.name}-minimum`}
                          className="input"
                          type="number"
                          min={0}
                          max={1000000000}
                          step="0.01"
                          value={settings[program.minimumBaseKey]}
                          onChange={(event) => updatePayrollSetting(
                            program.minimumBaseKey,
                            Number(event.target.value)
                          )}
                          required
                        />
                      </div>
                      <div>
                        <label className="label" htmlFor={`${program.name}-maximum`}>Monthly base cap (PHP)</label>
                        <input
                          id={`${program.name}-maximum`}
                          className="input"
                          type="number"
                          min={0}
                          max={1000000000}
                          step="0.01"
                          value={settings[program.maximumBaseKey]}
                          onChange={(event) => updatePayrollSetting(
                            program.maximumBaseKey,
                            Number(event.target.value)
                          )}
                          required
                        />
                      </div>
                    </div>
                    <p className="text-xs text-gray-600">A zero floor or cap means no limit.</p>
                  </section>
                ))}
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <section className="rounded-lg border border-cyan-200 bg-cyan-50/70 p-4">
                <h3 className="font-semibold text-cyan-950">How pay is calculated</h3>
                <ul className="mt-2 space-y-2 text-sm leading-5 text-cyan-950/85">
                  <li>Daily rates convert to an hourly equivalent using standard work hours. Direct hourly employees use their saved rate.</li>
                  <li>When overtime premium is off, recorded overtime hours remain unpaid; standard hours still receive base pay.</li>
                  <li>Approved point, task, piece-rate, and commission earnings count toward basic pay, gross pay, and 13th-month accrual.</li>
                </ul>
              </section>
              <section className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <h3 className="font-semibold text-ink-900">Contribution and break rules</h3>
                <ul className="mt-2 space-y-2 text-sm leading-5 text-gray-700">
                  <li>Contribution rates, pay basis, and monthly floors or caps are configurable. Monthly limits accumulate across runs in the same calendar month.</li>
                  <li>Employer shares add to employer cost, not employee deductions. Verify rates before processing; PhilHealth and Pag-IBIG stay off until configured.</li>
                  <li>13th-month accrual is separate from take-home pay. Unpaid break time is deducted only after elapsed time reaches standard hours plus the configured break duration.</li>
                </ul>
              </section>
            </div>
          </section>

          <div className="flex justify-end border-t border-gray-200 pt-4 xl:col-span-2">
            <button type="submit" className="btn-primary" disabled={saving || !hasUnsavedChanges}>
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      )}
      {settings && (
        <div className="space-y-6">
          <div id="data-settings" className="scroll-mt-32 space-y-6">
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div>
              <h2 className="font-display text-xl font-semibold tracking-tight text-ink-900">Database backups</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-gray-600">
                Export a portable Extended JSON backup. Restore replaces application collections and saves a recovery copy first.
              </p>
            </div>
            <a className="btn-primary inline-flex" href="/api/admin/database/export">
              Download Backup
            </a>
            <div className="space-y-3 border-t border-gray-200 pt-4">
              <h3 className="font-medium text-gray-900">Restore from backup</h3>
              <form onSubmit={importBackup} className="space-y-3">
                <label className="block">
                  <span className="sr-only">Choose backup file</span>
                  <input
                    className="block w-full text-sm text-gray-700 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-Inpay-50 file:text-Inpay-700 hover:file:bg-Inpay-100 cursor-pointer"
                    type="file"
                    accept=".json,application/json"
                    onChange={(event) => setRestoreFile(event.target.files?.[0] ?? null)}
                    required
                  />
                </label>
                <div>
                  <label className="label" htmlFor="restore-confirmation">
                    Type REPLACE APPLICATION DATA
                  </label>
                  <input
                    id="restore-confirmation"
                    className="input"
                    value={restoreConfirmation}
                    onChange={(event) => setRestoreConfirmation(event.target.value)}
                    required
                  />
                </div>
                <button
                  className="btn-primary"
                  type="submit"
                  disabled={operation !== '' || restoreConfirmation !== 'REPLACE APPLICATION DATA'}
                >
                  {operation === 'restore' ? 'Restoring...' : 'Restore Backup'}
                </button>
              </form>
            </div>
            <div className="space-y-2 border-t border-gray-200 pt-4">
              <h3 className="font-medium text-gray-900">Automatic recovery backups</h3>
              {backupError && <p role="alert" className="text-sm text-red-600">{backupError}</p>}
              {backups.length === 0 ? (
                <p className="text-sm text-gray-600">No recovery backups have been created yet.</p>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {backups.map((backup) => (
                    <li key={backup.id} className="flex items-center justify-between gap-4 py-2 text-sm">
                      <span className="min-w-0 truncate">
                        {backup.filename} · {new Date(backup.uploadDate).toLocaleString()}
                      </span>
                      <a
                        className="shrink-0 text-Inpay-600 hover:text-Inpay-700"
                        href={`/api/admin/database/backups/${backup.id}`}
                      >
                        Download
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <BackupScheduleSettings />
          </section>
          <section id="danger-zone" className="scroll-mt-32 space-y-3 rounded-xl border border-red-200 bg-red-50 p-5 shadow-sm sm:p-6">
              <h2 className="font-display text-xl font-semibold tracking-tight text-red-800">Danger zone</h2>
              <h3 className="font-medium text-red-700">Reset business data</h3>
              <p className="text-sm text-red-800">
                This removes payroll and inventory records after saving a recovery backup. Settings and the database itself are preserved.
              </p>
              <form onSubmit={resetBusinessData} className="flex flex-col gap-3 sm:flex-row">
                <input
                  className="input"
                  aria-label="Reset confirmation phrase"
                  placeholder="Type RESET ALL BUSINESS DATA"
                  value={resetConfirmation}
                  onChange={(event) => setResetConfirmation(event.target.value)}
                  required
                />
                <button
                  className="btn-ghost border-red-300 bg-white text-red-700 hover:bg-red-100 focus:ring-red-400"
                  type="submit"
                  disabled={operation !== '' || resetConfirmation !== 'RESET ALL BUSINESS DATA'}
                >
                  {operation === 'reset' ? 'Resetting...' : 'Reset Business Data'}
                </button>
              </form>
          </section>
          </div>
          <div id="access-settings" className="scroll-mt-32 grid items-start gap-6 xl:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="font-display text-xl font-semibold tracking-tight text-ink-900">System account</h2>
              <p className="mt-1 text-sm leading-6 text-gray-600">
                Signed in as <span className="font-medium">{adminUsername}</span>. Account credentials are stored in the database as a salted password hash.
              </p>
              {accountError && <p role="alert" className="mt-3 text-sm text-red-600">{accountError}</p>}
              {accountMessage && <p role="status" className="mt-3 text-sm text-green-700">{accountMessage}</p>}
              <form onSubmit={updateSystemAccount} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="flex justify-end md:col-span-2">
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-Inpay-500"
                    aria-pressed={accountPasswordsVisible}
                    onClick={() => setAccountPasswordsVisible((visible) => !visible)}
                  >
                    {accountPasswordsVisible
                      ? <EyeOff size={16} aria-hidden="true" />
                      : <Eye size={16} aria-hidden="true" />}
                    {accountPasswordsVisible ? 'Hide passwords' : 'Show passwords'}
                  </button>
                </div>
                <div>
                  <label className="label" htmlFor="account-current-password">Current password</label>
                  <input
                    id="account-current-password"
                    className="input"
                    type={accountPasswordsVisible ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={accountForm.currentPassword}
                    onChange={(event) => setAccountForm({ ...accountForm, currentPassword: event.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label" htmlFor="account-username">New username</label>
                  <input
                    id="account-username"
                    className="input"
                    autoComplete="username"
                    minLength={3}
                    maxLength={64}
                    pattern="[A-Za-z0-9._\-]{3,64}"
                    value={accountForm.username}
                    onChange={(event) => setAccountForm({ ...accountForm, username: event.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label" htmlFor="account-new-password">New password</label>
                  <input
                    id="account-new-password"
                    className="input"
                    type={accountPasswordsVisible ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={4}
                    maxLength={256}
                    value={accountForm.newPassword}
                    onChange={(event) => setAccountForm({ ...accountForm, newPassword: event.target.value })}
                    required
                  />
                  <p className="mt-1 text-xs text-gray-600">Use at least 4 characters.</p>
                </div>
                <div>
                  <label className="label" htmlFor="account-confirm-password">Confirm new password</label>
                  <input
                    id="account-confirm-password"
                    className="input"
                    type={accountPasswordsVisible ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={4}
                    maxLength={256}
                    value={accountForm.confirmPassword}
                    onChange={(event) => setAccountForm({ ...accountForm, confirmPassword: event.target.value })}
                    required
                  />
                </div>
                <div className="md:col-span-2 flex justify-end">
                  <button type="submit" className="btn-primary" disabled={accountSaving}>
                    {accountSaving ? 'Updating...' : 'Update System Account'}
                  </button>
                </div>
              </form>
            </section>
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="font-display text-xl font-semibold tracking-tight text-ink-900">Settings PIN</h2>
              <p className="mt-1 text-sm leading-6 text-gray-600">
                A 4-digit PIN is required each time you open Settings. The initial PIN is 0000; change it here.
              </p>
              {pinChangeError && <p role="alert" className="mt-3 text-sm text-red-600">{pinChangeError}</p>}
              {pinChangeMessage && <p role="status" className="mt-3 text-sm text-green-700">{pinChangeMessage}</p>}
              <form onSubmit={changeSettingsPin} className="mt-4 space-y-4">
                <div>
                  <label className="label" htmlFor="settings-current-pin">Current Settings PIN</label>
                  <input
                    id="settings-current-pin"
                    className="input"
                    type="password"
                    inputMode="numeric"
                    autoComplete="current-password"
                    pattern="[0-9]{4}"
                    maxLength={4}
                    value={pinChangeForm.currentPin}
                    onChange={(event) => setPinChangeForm({
                      ...pinChangeForm,
                      currentPin: event.target.value.replace(/\D/g, '').slice(0, 4),
                    })}
                    required
                  />
                </div>
                <div>
                  <label className="label" htmlFor="settings-new-pin">New 4-digit PIN</label>
                  <input
                    id="settings-new-pin"
                    className="input"
                    type="password"
                    inputMode="numeric"
                    autoComplete="new-password"
                    pattern="[0-9]{4}"
                    maxLength={4}
                    value={pinChangeForm.newPin}
                    onChange={(event) => setPinChangeForm({
                      ...pinChangeForm,
                      newPin: event.target.value.replace(/\D/g, '').slice(0, 4),
                    })}
                    required
                  />
                </div>
                <div>
                  <label className="label" htmlFor="settings-confirm-pin">Confirm new PIN</label>
                  <input
                    id="settings-confirm-pin"
                    className="input"
                    type="password"
                    inputMode="numeric"
                    autoComplete="new-password"
                    pattern="[0-9]{4}"
                    maxLength={4}
                    value={pinChangeForm.confirmPin}
                    onChange={(event) => setPinChangeForm({
                      ...pinChangeForm,
                      confirmPin: event.target.value.replace(/\D/g, '').slice(0, 4),
                    })}
                    required
                  />
                </div>
                <div className="flex justify-end">
                  <button type="submit" className="btn-primary" disabled={pinChangeSaving}>
                    {pinChangeSaving ? 'Updating...' : 'Change Settings PIN'}
                  </button>
                </div>
              </form>
            </section>
          </div>
          <TeamAccessSettings />
        </div>
      )}
      <section
        id="license-settings"
        className="scroll-mt-32 space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight text-ink-900">Third-party licenses</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-gray-600">
            Package names, versions, and license identifiers are generated from the production dependency lockfile.
            Review each package’s license file for its full terms.
          </p>
        </div>
        <details className="rounded-md border border-gray-200">
          <summary className="cursor-pointer rounded-md px-4 py-3 font-medium text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-Inpay-500">
            View {THIRD_PARTY_LICENSES.length} package licenses
          </summary>
          <div className="space-y-3 border-t border-gray-200 p-4">
            <div>
              <label className="label" htmlFor="license-search">Filter by package or license</label>
              <input
                id="license-search"
                className="input"
                type="search"
                value={licenseSearch}
                onChange={(event) => setLicenseSearch(event.target.value)}
                maxLength={100}
              />
            </div>
            <p role="status" aria-live="polite" className="text-sm text-gray-600">
              Showing {filteredLicenses.length} of {THIRD_PARTY_LICENSES.length} packages.
            </p>
            <div className="max-h-96 overflow-auto rounded-md border border-gray-200">
              <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
                <caption className="sr-only">Third-party package license identifiers</caption>
                <thead className="sticky top-0 bg-gray-50">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold text-gray-700">Package</th>
                    <th scope="col" className="px-4 py-3 font-semibold text-gray-700">Version</th>
                    <th scope="col" className="px-4 py-3 font-semibold text-gray-700">License</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredLicenses.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-3 text-gray-600">
                        No packages match that search.
                      </td>
                    </tr>
                  ) : filteredLicenses.map((dependency) => (
                    <tr key={`${dependency.name}@${dependency.version}`}>
                      <td className="break-all px-4 py-3 font-medium text-gray-900">{dependency.name}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-700">{dependency.version}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-700">{dependency.license}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </details>
      </section>
      </main>
    </div>
  );
}
