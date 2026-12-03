'use client';

import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { RELEASE_NOTES } from '@/lib/release-notes';

export type ReleaseNoteItem = {
  version: string;
  date: string;
  iso: string;
  title: string;
  body: string;
  latest?: boolean;
};

function newestFirst(items: ReleaseNoteItem[]) {
  return [...items].sort((left, right) => right.iso.localeCompare(left.iso));
}

export default function ReleaseNotes() {
  const [notes, setNotes] = useState<ReleaseNoteItem[]>(() => newestFirst(RELEASE_NOTES));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/release-notes', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Release notes unavailable.');
        return response.json();
      })
      .then((data) => {
        if (!cancelled && Array.isArray(data?.notes) && data.notes.length > 0) {
          setNotes(newestFirst(data.notes));
        }
      })
      .catch(() => {
        // Keep the bundled fallback notes when the bulletin is unavailable.
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <ol className="mt-10 border-l border-white/15 pl-6 sm:pl-8">
      {notes.map((note) => (
        <li key={note.version} className="relative pb-9 last:pb-0">
          <span className="absolute -left-6 top-2 h-2.5 w-2.5 rounded-full bg-signal ring-4 ring-ink-900 sm:-left-8" aria-hidden="true" />
          <time dateTime={note.iso} className="font-display text-sm text-signal">
            {note.date}
          </time>
          {note.latest && (
            <span className="ml-3 rounded-full border border-signal/40 bg-signal/10 px-2 py-0.5 text-xs text-signal">
              Latest
            </span>
          )}
          <details className="group mt-2" open={Boolean(note.latest)}>
            <summary className="release-summary flex cursor-pointer items-center gap-3 rounded-md font-display text-xl font-medium tracking-tight text-chalk focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 sm:text-2xl">
              <span>{note.title}</span>
              <span className="text-xs font-normal text-mist">{note.version}</span>
              <ChevronDown size={18} className="text-mist transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
            </summary>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-mist">{note.body}</p>
          </details>
        </li>
      ))}
    </ol>
  );
}
