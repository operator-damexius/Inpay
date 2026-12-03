'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Eye, EyeOff, RefreshCw, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { useBusinessName } from '@/hooks/use-business-name';

export default function AdminLoginPage() {
  const router = useRouter();
  const { businessName, error: businessNameError } = useBusinessName();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const login = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Admin sign-in failed.');
      router.replace('/dashboard');
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Admin sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-6 text-ink-900 sm:px-8">
      <div className="grid w-full max-w-6xl overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-[0_28px_90px_-40px_rgba(16,40,58,0.42)] lg:min-h-[640px] lg:grid-cols-[1.02fr_0.98fr]">
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink-900 p-10 text-chalk lg:flex xl:p-14">
          <div className="relative z-10">
            <Link href="/" aria-label="Inpay home" className="inline-flex items-center gap-3">
              <Image src="/inpay-logo.png" alt="" width={40} height={40} unoptimized className="h-10 w-10" />
              <span className="font-display text-2xl font-semibold tracking-tight">Inpay</span>
            </Link>
            {businessName && businessName.toLowerCase() !== 'inpay' && (
              <p className="ml-[52px] mt-1 text-sm text-mist">{businessName}</p>
            )}
          </div>

          <div className="relative z-10 my-8 max-w-md">
            <h2 className="font-display text-4xl font-semibold leading-tight xl:text-5xl">
              Manage payroll and inventory with clarity.
            </h2>
            <p className="mt-5 max-w-sm text-base leading-7 text-mist">
              Sign in to the tools assigned to your role, from pay periods to stock records.
            </p>

            <div aria-hidden="true" className="relative mt-9 max-w-sm pl-3">
              <div className="absolute bottom-3 left-0 top-3 w-px bg-signal/60" />
              <div className="relative rounded-lg bg-chalk p-5 text-ink-900 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.65)]">
                <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Payroll register</p>
                    <p className="mt-1 font-display text-base font-semibold">Pay period overview</p>
                  </div>
                  <span className="mt-1 flex h-7 w-7 items-center justify-center rounded-full bg-Inpay-50">
                    <span className="h-2 w-2 rounded-full bg-signal" />
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-[1fr_auto_auto] gap-x-4 text-[10px] font-medium text-slate-500">
                  <span>Team member</span>
                  <span>Hours</span>
                  <span>Net pay</span>
                </div>
                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4">
                    <span className="h-2 w-24 rounded-full bg-slate-200" />
                    <span className="h-2 w-8 rounded-full bg-slate-200" />
                    <span className="h-2 w-12 rounded-full bg-Inpay-100" />
                  </div>
                  <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4">
                    <span className="h-2 w-20 rounded-full bg-slate-200" />
                    <span className="h-2 w-7 rounded-full bg-slate-200" />
                    <span className="h-2 w-10 rounded-full bg-Inpay-100" />
                  </div>
                  <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4">
                    <span className="h-2 w-28 rounded-full bg-slate-200" />
                    <span className="h-2 w-9 rounded-full bg-slate-200" />
                    <span className="h-2 w-14 rounded-full bg-signal/40" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 flex items-start gap-3 border-t border-white/10 pt-5 text-sm leading-6 text-mist">
            <ShieldCheck size={18} className="mt-0.5 shrink-0 text-signal" aria-hidden="true" />
            <p>Authorized access only. Your session is protected and expires after eight hours.</p>
          </div>
        </aside>

        <section aria-labelledby="admin-login-title" className="flex items-center px-6 py-8 sm:px-12 lg:px-14">
          <div className="mx-auto w-full max-w-sm">
            <div className="mb-8 flex items-center justify-between lg:hidden">
              <Link href="/" className="inline-flex items-center gap-2" aria-label="Inpay home">
                <Image src="/inpay-logo.png" alt="" width={36} height={36} unoptimized className="h-9 w-9" />
                <span>
                  <span className="block font-display text-xl font-semibold leading-6 text-ink-900">Inpay</span>
                  <span className="block text-xs leading-4 text-slate-500">Payroll and inventory</span>
                </span>
              </Link>
              <ShieldCheck size={20} className="text-Inpay-700" aria-hidden="true" />
            </div>

            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium text-slate-600 transition-colors hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-Inpay-600 focus-visible:ring-offset-2"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Back to landing page
            </Link>

            <div className="mt-8">
              <h1 id="admin-login-title" className="font-display text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl">
                <span className="lg:hidden">Sign in</span>
                <span className="hidden lg:inline">Sign in to Inpay</span>
              </h1>
              <p className="mt-3 text-sm font-medium text-slate-600" role={businessNameError ? 'status' : undefined}>
                {businessNameError ? 'Company name unavailable' : businessName || 'Inpay'}
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Use your authorized account to access the tools assigned to you.
              </p>
            </div>

            {error && (
              <p id="admin-login-error" role="alert" aria-live="assertive" className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-5 text-red-800">
                {error}
              </p>
            )}

            <form onSubmit={login} className="mt-8 space-y-5" aria-busy={loading}>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="admin-username">
                  Username
                </label>
                <input
                  id="admin-username"
                  name="username"
                  className="input min-h-12"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  disabled={loading}
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="admin-password">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    name="password"
                    className="input min-h-12 pr-12"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    disabled={loading}
                    required
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 inline-flex min-h-11 min-w-11 items-center justify-center rounded-r-md text-slate-600 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-Inpay-600 disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    aria-controls="admin-password"
                    disabled={loading}
                  >
                    {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                className="cta-primary min-h-14 w-full justify-center focus:ring-offset-white disabled:cursor-not-allowed disabled:opacity-60"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <RefreshCw size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    Signing in…
                  </>
                ) : 'Sign in'}
              </button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
