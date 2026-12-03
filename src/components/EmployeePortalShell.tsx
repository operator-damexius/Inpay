import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import EmployeePortalClock from '@/components/EmployeePortalClock';

type EmployeePortalShellProps = {
  businessName: string;
  sectionLabel: string;
  actionHref: string;
  actionLabel: string;
  children: ReactNode;
  businessNameError?: boolean;
};

export default function EmployeePortalShell({
  businessName,
  sectionLabel,
  actionHref,
  actionLabel,
  children,
  businessNameError = false,
}: EmployeePortalShellProps) {
  return (
    <div className="min-h-screen bg-ink-900 text-chalk">
      <header className="border-b border-white/10 bg-ink-800">
        <div className="mx-auto flex min-h-[88px] w-full max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Image src="/inpay-logo.png" alt="Inpay logo" width={40} height={40} className="h-10 w-10 shrink-0 rounded-lg" />
            <div className="min-w-0">
              <p className="max-w-48 truncate text-lg font-bold leading-tight text-chalk" role={businessNameError ? 'status' : undefined}>
                {businessNameError ? 'Company name unavailable' : businessName}
              </p>
              <p className="max-w-48 truncate text-xs text-mist">{sectionLabel}</p>
            </div>
          </div>
          <EmployeePortalClock />
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <nav aria-label={`${sectionLabel} navigation`} className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm font-medium text-mist transition-colors hover:bg-white/5 hover:text-chalk focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Back to landing page
          </Link>
          <Link
            href={actionHref}
            className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-lg border border-white/15 px-3 text-sm font-semibold text-mint transition-colors hover:bg-white/5 hover:text-chalk focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900"
          >
            {actionLabel}
          </Link>
        </nav>
        {children}
      </main>
    </div>
  );
}
