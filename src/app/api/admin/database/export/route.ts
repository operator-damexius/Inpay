import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongoose';
import { exportDatabaseBackup } from '@/lib/admin-database';
import { getAdminSettingsUsername } from '@/lib/admin-auth';
import { recordAuditEvent } from '@/lib/audit-log';

export async function GET(request: Request) {
  const username = await getAdminSettingsUsername(request);
  if (!username) {
    return NextResponse.json({ error: 'Enter the Settings PIN to continue.' }, { status: 401 });
  }
  try {
    await connectToDatabase();
    const backup = await exportDatabaseBackup();
    await recordAuditEvent(
      { accountId: '', username, role: 'systemAdmin' },
      'EXPORT',
      'database backup'
    );
    const filename = `inpay-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    return new NextResponse(new Uint8Array(backup), {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Database export failed:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Database export failed.' },
      { status: 500 }
    );
  }
}
