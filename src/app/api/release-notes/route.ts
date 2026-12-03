import { NextResponse } from 'next/server';
import ReleaseNote from '@/models/ReleaseNote';
import { connectToDatabase } from '@/lib/mongoose';
import { withErrorHandler, ApiError } from '@/lib/api-handler';
import { getAdminUsername, isSameOriginRequest } from '@/lib/admin-auth';

function toNote(note: {
  version: string;
  date: string;
  iso: string;
  title: string;
  body: string;
  latest: boolean;
}) {
  return {
    version: note.version,
    date: note.date,
    iso: note.iso,
    title: note.title,
    body: note.body,
    latest: note.latest,
  };
}

export const GET = withErrorHandler(async () => {
  await connectToDatabase();
  const notes = await ReleaseNote.find({}).sort({ date: -1 }).exec();
  return NextResponse.json({
    notes: notes.map((note) => toNote(note)),
  });
});

export const PUT = withErrorHandler(async (request: Request) => {
  const adminUsername = await getAdminUsername(request);
  if (!adminUsername) {
    return NextResponse.json({ error: 'Admin login required.' }, { status: 401 });
  }
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const body = await request.json();
  const notes = body?.notes;
  if (!Array.isArray(notes) || notes.length === 0) {
    throw new ApiError('Release notes must be a non-empty list.', 400);
  }

  const cleanedNotes: Array<{
    version: string;
    date: string;
    iso: string;
    title: string;
    body: string;
    latest: boolean;
  }> = [];
  for (const note of notes) {
    const version = String(note?.version ?? '').trim();
    const date = String(note?.date ?? '').trim();
    const iso = String(note?.iso ?? '').trim();
    const title = String(note?.title ?? '').trim();
    const bodyText = String(note?.body ?? '').trim();
    if (!version || !date || !iso || !title || !bodyText) {
      throw new ApiError('Every release note needs a version, date, title and body.', 400);
    }
    cleanedNotes.push({ version, date, iso, title, body: bodyText, latest: Boolean(note?.latest) });
  }

  await connectToDatabase();
  await ReleaseNote.deleteMany({});
  if (cleanedNotes.length > 0) {
    await ReleaseNote.insertMany(cleanedNotes);
  }

  const updated = await ReleaseNote.find({}).sort({ date: -1 }).exec();
  return NextResponse.json({
    notes: updated.map((note) => toNote(note)),
  });
});
