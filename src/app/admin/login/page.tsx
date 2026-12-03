'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import Link from 'next/link';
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
    <div className="mx-4 mt-12 max-w-md rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur sm:mx-auto">
      <Link
        href="/"
        className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium text-mist transition-colors hover:text-chalk focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 focus-visible:ring-offset-ink-800"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Back to landing page
      </Link>
      <h1 className="mb-2 font-display text-3xl font-semibold text-chalk">Admin sign in</h1>
      <p className="mb-2 text-sm text-mist" role={businessNameError ? 'status' : undefined}>
        {businessNameError ? 'Company name unavailable' : businessName || 'Inpay'}
      </p>
      <p className="mb-6 text-sm text-mist">
        Sign in to access settings and database tools.
      </p>
      {error && (
        <p id="admin-login-error" role="alert" aria-live="assertive" className="mb-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </p>
      )}
      <form onSubmit={login} className="space-y-4" aria-busy={loading}>
        <div>
          <label className="block text-sm font-semibold text-mist mb-1" htmlFor="admin-username">Username</label>
          <input
            id="admin-username"
            name="username"
            className="input"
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
          <label className="block text-sm font-semibold text-mist mb-1" htmlFor="admin-password">Password</label>
          <div className="relative">
            <input
              id="admin-password"
              name="password"
              className="input pr-12"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={loading}
              required
            />
            <button
              type="button"
              className="absolute inset-y-0 right-0 inline-flex items-center rounded-r-md px-3 text-gray-600 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-Inpay-500 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              aria-controls="admin-password"
              disabled={loading}
            >
              {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
            </button>
          </div>
        </div>
        <button type="submit" className="cta-primary w-full" disabled={loading}>
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
      </form>
    </div>
  );
}
