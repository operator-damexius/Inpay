import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongoose';
import { listRecoveryBackups } from '@/lib/admin-database';
import { getAdminSettingsUsername } from '@/lib/admin-auth';

export async function GET(request: Request) {
  if (!(await getAdminSettingsUsername(request))) {
    return NextResponse.json({ error: 'Enter the Settings PIN to continue.' }, { status: 401 });
  }
  try {
    await connectToDatabase();
    return NextResponse.json(await listRecoveryBackups());
  } catch (error) {
    console.error('Could not list database backups:', error);
    return NextResponse.json({ error: 'Could not list database backups.' }, { status: 500 });
  }
}
