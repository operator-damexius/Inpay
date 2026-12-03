'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useBusinessName } from '@/hooks/use-business-name';

export default function Navbar({ showSettingsSections = false }: { showSettingsSections?: boolean }) {
  const router = useRouter();
  const { businessName, error: businessNameError } = useBusinessName();
  const [role, setRole] = useState<string | null>(null);
  const [logoutError, setLogoutError] = useState('');
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/session', { cache: 'no-store' })
      .then(async (response) => {
        const session = await response.json();
        if (!response.ok) throw new Error(session.error || 'Could not load your account.');
        return session as { role?: string | null };
      })
      .then((session) => { if (active) setRole(session.role ?? null); })
      .catch((error) => {
        if (active) {
          setRole(null);
          setSessionError(error instanceof Error ? error.message : 'Could not load your account.');
        }
      });
    return () => { active = false; };
  }, []);

  const logout = async () => {
    setLogoutError('');
    try {
      const response = await fetch('/api/admin/logout', { method: 'POST' });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || 'Could not sign out.');
      }
      router.replace('/admin/login');
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Could not sign out.');
    }
  };

  const isSystemAdmin = role === 'systemAdmin';
  const canAccessPayroll = isSystemAdmin || role === 'payrollManager';
  const canAccessInventory = isSystemAdmin || role === 'inventoryManager';
  const companyName = businessName && businessName.toLowerCase() !== 'inpay' ? businessName : null;

  return (
    <nav className="border-b border-white/10 bg-ink-800 sticky top-0 z-20 print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <div className="flex items-center gap-2">
            <Image src="/inpay-logo.png" alt="Inpay logo" width={32} height={32} unoptimized className="w-8 h-8" />
            <div className="flex min-w-0 flex-col">
              <span className="font-bold text-xl leading-tight tracking-tight text-chalk">Inpay</span>
              {companyName && <span className="max-w-40 truncate text-xs leading-tight text-mist">{companyName}</span>}
            </div>
          </div>
          <div className="hidden md:flex items-center gap-6">
            {canAccessPayroll && <Link href="/payroll" className="text-mist hover:text-signal font-medium px-3 py-2 rounded-md hover:bg-white/5">Payroll</Link>}
            {canAccessInventory && <Link href="/inventory" className="text-mist hover:text-signal font-medium px-3 py-2 rounded-md hover:bg-white/5">Inventory</Link>}
            {isSystemAdmin && <Link href="/settings" className="text-mist hover:text-signal font-medium px-3 py-2 rounded-md hover:bg-white/5">Settings</Link>}
            {isSystemAdmin && <Link href="/dashboard" className="text-mint font-medium px-3 py-2 rounded-md hover:bg-white/5">Home</Link>}
            <button type="button" onClick={logout} className="text-mist hover:text-signal font-medium px-3 py-2 rounded-md hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal">
              Sign out
            </button>
          </div>
          <details className="relative md:hidden">
            <summary className="cursor-pointer rounded-md border border-white/15 px-3 py-2 text-sm font-medium text-chalk">
              Menu
            </summary>
            <div className="absolute right-0 top-full z-30 mt-2 w-44 rounded-md border border-white/15 bg-ink-800 py-1 shadow-lg">
              {canAccessPayroll && <Link href="/payroll" className="block px-4 py-2 text-sm text-mist hover:bg-white/5">Payroll</Link>}
              {canAccessInventory && <Link href="/inventory" className="block px-4 py-2 text-sm text-mist hover:bg-white/5">Inventory</Link>}
              {isSystemAdmin && <Link href="/settings" className="block px-4 py-2 text-sm text-mist hover:bg-white/5">Settings</Link>}
              {isSystemAdmin && <Link href="/dashboard" className="block px-4 py-2 text-sm text-mint hover:bg-white/5">Home</Link>}
              <button type="button" onClick={logout} className="block w-full px-4 py-2 text-left text-sm text-mist hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-signal">
                Sign out
              </button>
            </div>
          </details>
        </div>
        {logoutError && <p role="alert" className="pb-2 text-sm text-red-300">{logoutError}</p>}
        {sessionError && <p role="alert" className="pb-2 text-sm text-red-300">{sessionError}</p>}
        {businessNameError && (
          <p role="alert" className="pb-2 text-sm text-red-300">Could not load the company name from Settings.</p>
        )}
        {showSettingsSections && isSystemAdmin && (
          <div className="-mx-4 flex gap-2 overflow-x-auto border-t border-white/10 py-2 sm:mx-0">
            <Link className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-mist hover:bg-white/5" href="/settings#business-settings">Business</Link>
            <Link className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-mist hover:bg-white/5" href="/settings#fiscal-settings">Fiscal</Link>
            <Link className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-mist hover:bg-white/5" href="/settings#payroll-settings">Payroll</Link>
            <Link className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-mist hover:bg-white/5" href="/settings#pay-method-setup">Pay methods</Link>
            <Link className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-mist hover:bg-white/5" href="/settings#access-settings">Access</Link>
            <Link className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-mist hover:bg-white/5" href="/settings#team-access">Team</Link>
            <Link className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-mist hover:bg-white/5" href="/settings#data-settings">Data &amp; backups</Link>
            <Link className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-red-400 hover:bg-white/5" href="/settings#danger-zone">Danger zone</Link>
            <Link className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-mist hover:bg-white/5" href="/settings#license-settings">Licenses</Link>
          </div>
        )}
      </div>
    </nav>
  );
}
