'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function SiteFooter() {
  const pathname = usePathname();
  if (pathname !== '/') return null;

  return (
    <footer className="border-t border-white/10 bg-ink-900 text-mist print:hidden">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-4 text-sm text-mist sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <span>Legal and privacy information</span>
        <nav aria-label="Legal">
          <ul className="flex gap-4">
            <li>
              <Link className="hover:text-signal hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal" href="/privacy">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link className="hover:text-signal hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal" href="/terms">
                Terms of Service
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
