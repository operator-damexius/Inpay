'use client';

import Link from 'next/link';
import { ReactNode, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';

export default function AdminGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [verifiedPath, setVerifiedPath] = useState<string | null>(null);
  const [verificationError, setVerificationError] = useState<{ pathname: string; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    const isWithin = (basePath: string) => pathname === basePath || pathname.startsWith(`${basePath}/`);
    fetch('/api/admin/session', { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(result?.error || 'Could not verify the system account session.');
        }
        if (!result?.authenticated) {
          router.replace('/admin/login');
          return;
        }
        const role = typeof result.role === 'string' ? result.role : null;
        const hasAccess = role === 'systemAdmin' ||
          (role === 'payrollManager' && isWithin('/payroll')) ||
          (role === 'inventoryManager' && isWithin('/inventory'));
        if (!hasAccess) {
          router.replace(role === 'inventoryManager' ? '/inventory' : '/payroll');
          return;
        }
        if (active) setVerifiedPath(pathname);
      })
      .catch((sessionError) => {
        if (active) {
          setVerificationError({
            pathname,
            message: sessionError instanceof Error
              ? sessionError.message
              : 'Could not verify the system account session.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [pathname, router]);

  if (verificationError?.pathname === pathname) {
    return (
      <main className="mx-auto max-w-xl p-6">
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {verificationError.message}
        </p>
        <div className="mt-4 flex gap-2">
          <button
            className="btn-ghost flex-1 border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400"
            onClick={() => router.back()}
            aria-label="Go back"
          >
            Back
          </button>
          <Link
            href="/admin/login"
            className="btn-primary flex-1"
            aria-label="Go to sign in"
          >
            Sign In
          </Link>
        </div>
      </main>
    );
  }
  if (verifiedPath !== pathname) {
    return <div className="min-h-screen flex items-center justify-center text-gray-700">Checking sign-in...</div>;
  }
  return children;
}
