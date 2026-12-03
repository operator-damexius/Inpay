import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongoose';
import { downloadRecoveryBackup, isValidBackupId } from '@/lib/admin-database';
import { getAdminSettingsUsername } from '@/lib/admin-auth';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await getAdminSettingsUsername(request))) {
    return NextResponse.json({ error: 'Enter the Settings PIN to continue.' }, { status: 401 });
  }
  const { id } = await params;
  if (!isValidBackupId(id)) {
    return NextResponse.json({ error: 'Invalid backup ID.' }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const backup = await downloadRecoveryBackup(id);
    return new NextResponse(new Uint8Array(backup), {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': 'attachment; filename="inpay-recovery-backup.json"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Database backup download failed:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Database backup download failed.' },
      { status: 404 }
    );
  }
}
