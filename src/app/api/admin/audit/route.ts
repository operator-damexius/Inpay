import { NextResponse } from 'next/server';
import AuditEvent from '@/models/AuditEvent';
import { connectToDatabase } from '@/lib/mongoose';
import { getAdminSettingsUsername } from '@/lib/admin-auth';
import { withErrorHandler } from '@/lib/api-handler';

export const GET = withErrorHandler(async (request: Request) => {
  if (!(await getAdminSettingsUsername(request))) {
    return NextResponse.json({ error: 'Enter the Settings PIN to continue.' }, { status: 401 });
  }
  await connectToDatabase();
  const events = await AuditEvent.find()
    .sort({ createdAt: -1 })
    .limit(100)
    .select('actor role action resource createdAt')
    .lean();
  return NextResponse.json(events);
});
