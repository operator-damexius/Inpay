import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import AppSettings from '@/models/AppSettings';
import { connectToDatabase } from '@/lib/mongoose';
import { pruneScheduledBackups, storeRecoveryBackup } from '@/lib/admin-database';

export const dynamic = 'force-dynamic';

function isAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get('authorization') || '';
  if (!secret || !authorization.startsWith('Bearer ')) return false;
  const supplied = authorization.slice('Bearer '.length);
  return timingSafeEqual(
    createHash('sha256').update(supplied).digest(),
    createHash('sha256').update(secret).digest()
  );
}

function localDateParts(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  }).formatToParts(date);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

export async function GET(request: Request) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'CRON_SECRET is not configured.' }, { status: 503 });
  }
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized scheduled backup request.' }, { status: 401 });
  }

  await connectToDatabase();
  const settings = await AppSettings.findOne({ key: 'global' });
  if (!settings?.backupScheduleEnabled) {
    return NextResponse.json({ skipped: true, reason: 'Scheduled backups are disabled.' });
  }
  const timezone = settings.timezone || 'Asia/Manila';
  const now = new Date();
  const today = localDateParts(now, timezone);
  const localStamp = `${today.year}-${today.month}-${today.day}`;
  if (settings.backupScheduleCadence === 'weekly') {
    const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(today.weekday);
    if (weekday !== settings.backupScheduleDay) {
      return NextResponse.json({ skipped: true, reason: 'Not the configured backup day.' });
    }
  }
  if (settings.lastScheduledBackupAt) {
    const last = localDateParts(settings.lastScheduledBackupAt, timezone);
    if (`${last.year}-${last.month}-${last.day}` === localStamp) {
      return NextResponse.json({ skipped: true, reason: 'A backup already ran today.' });
    }
  }

  const backup = await storeRecoveryBackup('scheduled');
  settings.lastScheduledBackupAt = now;
  await settings.save();
  const removed = await pruneScheduledBackups(settings.backupScheduleRetention);
  return NextResponse.json({ backup, removed, completedAt: now });
}
