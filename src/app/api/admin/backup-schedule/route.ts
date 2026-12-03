import { NextResponse } from 'next/server';
import AppSettings from '@/models/AppSettings';
import { connectToDatabase } from '@/lib/mongoose';
import { getAdminSettingsUsername, isSameOriginRequest } from '@/lib/admin-auth';
import { recordAuditEvent } from '@/lib/audit-log';
import { withErrorHandler } from '@/lib/api-handler';

export const GET = withErrorHandler(async (request: Request) => {
  if (!(await getAdminSettingsUsername(request))) {
    return NextResponse.json({ error: 'Enter the Settings PIN to continue.' }, { status: 401 });
  }
  await connectToDatabase();
  let settings = await AppSettings.findOne({ key: 'global' });
  if (!settings) settings = await AppSettings.create({ key: 'global' });
  return NextResponse.json({
    enabled: settings.backupScheduleEnabled,
    cadence: settings.backupScheduleCadence,
    day: settings.backupScheduleDay,
    retention: settings.backupScheduleRetention,
    lastRunAt: settings.lastScheduledBackupAt ?? null,
    cronConfigured: Boolean(process.env.CRON_SECRET),
  });
});

export const PUT = withErrorHandler(async (request: Request) => {
  const username = await getAdminSettingsUsername(request);
  if (!username) {
    return NextResponse.json({ error: 'Enter the Settings PIN to continue.' }, { status: 401 });
  }
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return NextResponse.json({ error: 'Backup schedule settings are invalid.' }, { status: 400 });
  }
  const values = body as Record<string, unknown>;
  if (
    typeof values.enabled !== 'boolean' ||
    (values.cadence !== 'daily' && values.cadence !== 'weekly') ||
    !Number.isInteger(values.day) ||
    Number(values.day) < 0 ||
    Number(values.day) > 6 ||
    !Number.isInteger(values.retention) ||
    Number(values.retention) < 1 ||
    Number(values.retention) > 50
  ) {
    return NextResponse.json({ error: 'Choose a valid cadence, weekday, and retention between 1 and 50 backups.' }, { status: 400 });
  }

  await connectToDatabase();
  let settings = await AppSettings.findOne({ key: 'global' });
  if (!settings) settings = await AppSettings.create({ key: 'global' });
  settings.backupScheduleEnabled = values.enabled;
  settings.backupScheduleCadence = values.cadence;
  settings.backupScheduleDay = Number(values.day);
  settings.backupScheduleRetention = Number(values.retention);
  await settings.save();
  await recordAuditEvent(
    { accountId: '', username, role: 'systemAdmin' },
    'UPDATE',
    'scheduled backup settings'
  );
  return NextResponse.json({
    enabled: settings.backupScheduleEnabled,
    cadence: settings.backupScheduleCadence,
    day: settings.backupScheduleDay,
    retention: settings.backupScheduleRetention,
    lastRunAt: settings.lastScheduledBackupAt ?? null,
    cronConfigured: Boolean(process.env.CRON_SECRET),
  });
});
