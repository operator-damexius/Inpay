'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';

type ReleaseNoteDraft = {
  version: string;
  date: string;
  title: string;
  body: string;
  latest: boolean;
};

const EMPTY_NOTE: ReleaseNoteDraft = { version: '', date: '', title: '', body: '', latest: false };

export default function AdminReleaseNotesPage() {
  const router = useRouter();
  const [notes, setNotes] = useState<ReleaseNoteDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setError('');
      try {
        const response = await fetch('/api/release-notes', { cache: 'no-store' });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.error || 'Could not load release notes.');
        const loaded: ReleaseNoteDraft[] = Array.isArray(data?.notes)
          ? data.notes.map((note: ReleaseNoteDraft) => ({
              version: note.version ?? '',
              date: note.date ?? '',
              title: note.title ?? '',
              body: note.body ?? '',
              latest: Boolean(note.latest),
            }))
          : [];
        if (!cancelled) setNotes(loaded.length > 0 ? loaded : [{ ...EMPTY_NOTE }]);
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Could not load release notes.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const updateNote = (index: number, field: keyof ReleaseNoteDraft, value: string | boolean) => {
    setSaved(false);
    setNotes((current) => current.map((note, noteIndex) => (noteIndex === index ? { ...note, [field]: value } : note)));
  };

  const addNote = () => {
    setSaved(false);
    setNotes((current) => [...current, { ...EMPTY_NOTE }]);
  };

  const removeNote = (index: number) => {
    setSaved(false);
    setNotes((current) => current.filter((_, noteIndex) => noteIndex !== index));
  };

  const saveNotes = async () => {
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const response = await fetch('/api/release-notes', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Could not save release notes.');
      setSaved(true);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save release notes.');
    } finally {
      setSaving(false);
    }
  };

  const renderEditor = (index: number) => {
    const note = notes[index];
    if (!note) return null;
    return (
      <div key={index} className="panel mb-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-chalk">Release note</h2>
          {notes.length > 1 && (
            <button type="button" className="btn-ghost" onClick={() => removeNote(index)}>
              Remove
            </button>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-semibold text-mist mb-1" htmlFor={`version-${index}`}>Version</label>
            <input id={`version-${index}`} className="input" value={note.version} onChange={(event) => updateNote(index, 'version', event.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-semibold text-mist mb-1" htmlFor={`date-${index}`}>Date</label>
            <input id={`date-${index}`} className="input" value={note.date} onChange={(event) => updateNote(index, 'date', event.target.value)} />
          </div>
        </div>
        <div>
          <label className="block text-sm font-semibold text-mist mb-1" htmlFor={`title-${index}`}>Title</label>
          <input id={`title-${index}`} className="input" value={note.title} onChange={(event) => updateNote(index, 'title', event.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-semibold text-mist mb-1" htmlFor={`body-${index}`}>Body</label>
          <textarea id={`body-${index}`} className="input" rows={3} value={note.body} onChange={(event) => updateNote(index, 'body', event.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-mist">
          <input type="checkbox" className="h-4 w-4" checked={note.latest} onChange={(event) => updateNote(index, 'latest', event.target.checked)} />
          Mark as latest
        </label>
      </div>
    );
  };

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="page-title">Release notes bulletin</h1>
        <p className="page-subtitle">This public bulletin is shown on the landing page under “Release notes &amp; updates”.</p>
      </div>
      {error && <p role="alert" className="mb-4 text-sm text-red-400">{error}</p>}
      {saved && <p className="mb-4 text-sm text-green-400">Release notes saved.</p>}
      {loading ? (
        <p className="text-mist">Loading release notes...</p>
      ) : (
        <>
          {notes.map((note, index) => renderEditor(index))}
          <button type="button" className="btn-ghost mb-4" onClick={addNote}>Add release note</button>
          <button type="button" className="btn-primary" disabled={saving} onClick={() => void saveNotes()}>
            {saving ? 'Saving...' : 'Save release notes'}
          </button>
        </>
      )}
      <div className="mt-8">
        <button type="button" className="btn-ghost" onClick={() => router.push('/')}>Back to landing page preview</button>
      </div>
    </AppShell>
  );
}
