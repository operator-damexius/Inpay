import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import ReleaseNotes from '@/components/ReleaseNotes';

export const metadata: Metadata = {
  title: 'Release notes | Inpay',
  description: 'Read the latest product updates for Inpay payroll, attendance, and inventory.',
};

export default function ReleaseNotesPage() {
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
        <div className="mx-auto flex max-w-6xl items-center px-6 py-5">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-semibold text-mist hover:text-chalk focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-signal"
          >
            <ArrowLeft size={17} aria-hidden="true" />
            Back to Inpay
          </Link>
        </div>
      </header>

      <main id="main" className="relative z-10 mx-auto max-w-4xl px-6 pb-20">
        <section className="pt-12 sm:pt-16">
          <p className="text-sm font-medium text-signal">Product updates</p>
          <h1 className="mt-4 font-display text-4xl font-semibold leading-tight tracking-[-0.035em] text-chalk sm:text-5xl">
            What’s new in Inpay
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-mist">
            Recent changes to payroll, attendance, and inventory.
          </p>
        </section>
        <ReleaseNotes />
      </main>
    </div>
  );
}
