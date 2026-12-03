import Link from 'next/link';
import type { ReactNode } from 'react';

type LegalSectionLink = {
  id: string;
  title: string;
};

type LegalDocumentLayoutProps = {
  title: string;
  relatedHref: string;
  relatedTitle: string;
  sections: readonly LegalSectionLink[];
  children: ReactNode;
};

export default function LegalDocumentLayout({
  title,
  relatedHref,
  relatedTitle,
  sections,
  children,
}: LegalDocumentLayoutProps) {
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10 sm:px-6 lg:px-8">
      <article className="mx-auto max-w-4xl space-y-6 rounded-lg border border-gray-200 bg-white p-6 shadow-sm sm:p-10">
        <nav aria-label="Legal document navigation" className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
          <Link
            href="/"
            className="rounded-sm text-Inpay-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-Inpay-700"
          >
            Back to Inpay
          </Link>
          <Link
            href={relatedHref}
            className="rounded-sm text-Inpay-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-Inpay-700"
          >
            Read {relatedTitle}
          </Link>
        </nav>

        <header className="space-y-2">
          <h1 className="text-3xl font-bold text-gray-900">{title}</h1>
          <p className="text-sm text-gray-600">
            Effective date: <time dateTime="2026-10-01">October 1, 2026</time>
          </p>
        </header>

        <aside
          aria-label="Draft status"
          className="rounded-md border border-amber-300 bg-amber-50 p-4 text-amber-950"
        >
          <p>
            <span className="font-semibold">Draft for review.</span> This page still contains placeholders.
            Complete the remaining business-specific details and obtain qualified legal review before
            publishing it as final.
          </p>
        </aside>

        <nav
          aria-label={`Contents of ${title}`}
          className="rounded-md border border-gray-200 bg-gray-50 p-4"
        >
          <h2 className="text-base font-semibold text-gray-900">On this page</h2>
          <ol className="mt-3 grid gap-2 sm:grid-cols-2">
            {sections.map((section, index) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="rounded-sm text-sm text-Inpay-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-Inpay-700"
                >
                  {index + 1}. {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="space-y-6">{children}</div>

        <nav
          aria-label="Related pages"
          className="flex flex-wrap gap-x-6 gap-y-2 border-t border-gray-200 pt-4 text-sm font-medium"
        >
          <Link
            href={relatedHref}
            className="rounded-sm text-Inpay-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-Inpay-700"
          >
            Read {relatedTitle}
          </Link>
          <Link
            href="/"
            className="rounded-sm text-Inpay-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-Inpay-700"
          >
            Back to Inpay
          </Link>
        </nav>
      </article>
    </main>
  );
}
