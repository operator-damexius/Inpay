import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import LiveClock from '@/components/LiveClock';

export const metadata: Metadata = {
  title: 'Inpay | Payroll, inventory and attendance',
  description: 'Manage payroll, attendance, and inventory in one place. Employees can clock in with an ID and PIN.',
};

export default function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-ink-900 text-chalk">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-signal focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <div className="landing-grid pointer-events-none absolute inset-0" aria-hidden="true" />

      <header className="relative z-10 border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-5">
          <div className="flex items-center gap-3">
            <Image src="/inpay-logo.png" alt="Inpay logo" width={40} height={40} className="h-10 w-10 rounded-lg" priority />
            <span className="font-display text-xl font-semibold tracking-tight text-chalk">Inpay</span>
          </div>
        </div>
      </header>

      <main id="main" className="relative z-10 mx-auto max-w-6xl px-6 pb-24">
        <section className="grid items-center gap-10 py-12 sm:py-16 md:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.85fr)] md:gap-10 lg:gap-16 lg:py-20">
          <div>
            <p className="mb-5 text-sm font-medium text-signal">For employees and managers</p>
            <h1 className="max-w-3xl font-display text-4xl font-semibold leading-[1.06] tracking-[-0.035em] sm:text-5xl lg:text-6xl">
              Payroll, attendance, and inventory in one place.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-mist">
              Keep work hours clear, review pay runs, and track stock. Employees clock in with an ID and PIN; managers sign in to manage operations.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link href="/attendance" className="cta-primary group">
                Employee clock-in
                <ArrowRight size={19} className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
              </Link>
              <Link href="/admin/login" className="cta-secondary">
                Manager sign-in
              </Link>
            </div>
            <p className="mt-4 text-sm text-mist">
              Employees need their ID and 4-digit PIN. Managers use their account to sign in.
            </p>
          </div>

          <aside className="border-l border-white/10 pl-0 md:pl-8 lg:pl-10" aria-label="Current local time">
            <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/20 backdrop-blur sm:p-8">
              <p className="text-sm text-mist">Current time in Manila</p>
              <div className="mt-3">
                <LiveClock />
              </div>
              <p className="mt-5 border-t border-white/10 pt-4 text-sm leading-relaxed text-mist">
                Attendance records follow Asia/Manila time.
              </p>
            </div>
          </aside>
        </section>

        <section aria-labelledby="operations-heading" className="border-t border-white/10 py-10 sm:py-12">
          <h2 id="operations-heading" className="font-display text-2xl font-semibold tracking-tight text-chalk">
            A clearer view of daily operations
          </h2>
          <div className="mt-7 grid gap-7 md:grid-cols-3 md:gap-8">
            <article className="border-t border-signal/50 pt-4">
              <h3 className="font-display text-lg font-semibold text-chalk">Payroll</h3>
              <p className="mt-2 text-sm leading-relaxed text-mist">
                Prepare pay runs and review deductions before approval.
              </p>
            </article>
            <article className="border-t border-signal/50 pt-4">
              <h3 className="font-display text-lg font-semibold text-chalk">Attendance</h3>
              <p className="mt-2 text-sm leading-relaxed text-mist">
                Record PIN-based time, manage schedules, and review employee requests.
              </p>
            </article>
            <article className="border-t border-signal/50 pt-4">
              <h3 className="font-display text-lg font-semibold text-chalk">Inventory</h3>
              <p className="mt-2 text-sm leading-relaxed text-mist">
                Track stock by location, handle transfers, and count items.
              </p>
            </article>
          </div>
        </section>

        <section aria-label="Product updates" className="flex flex-col gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-chalk">Release notes and updates</h2>
            <p className="mt-1 text-sm text-mist">See what has changed in Inpay.</p>
          </div>
          <Link
            href="/release-notes"
            className="inline-flex min-h-11 items-center gap-2 self-start rounded-md text-sm font-semibold text-signal underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-signal sm:self-auto"
          >
            View updates
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </section>
      </main>
    </div>
  );
}
