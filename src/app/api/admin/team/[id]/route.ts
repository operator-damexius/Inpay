import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { NextResponse } from 'next/server';
import StaffAccount from '@/models/StaffAccount';
import { connectToDatabase } from '@/lib/mongoose';
import { getAdminSettingsUsername, isSameOriginRequest } from '@/lib/admin-auth';
import { recordAuditEvent } from '@/lib/audit-log';
import { withErrorHandler } from '@/lib/api-handler';

export const PATCH = withErrorHandler(async (
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) => {
  const actor = await getAdminSettingsUsername(request);
  if (!actor) return NextResponse.json({ error: 'Enter the Settings PIN to continue.' }, { status: 401 });
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json({ error: 'Invalid staff account.' }, { status: 400 });
  }
  const body: unknown = await request.json().catch(() => null);
  if (
    typeof body !== 'object' ||
    body === null ||
    Array.isArray(body) ||
    !('isActive' in body) ||
    typeof body.isActive !== 'boolean'
  ) {
    return NextResponse.json({ error: 'Choose whether the account is active.' }, { status: 400 });
  }

  await connectToDatabase();
  const account = await StaffAccount.findById(id);
  if (!account) return NextResponse.json({ error: 'Staff account not found.' }, { status: 404 });
  account.isActive = body.isActive;
  account.sessionVersion = randomBytes(16).toString('hex');
  await account.save();
  await recordAuditEvent(
    { accountId: '', username: actor, role: 'systemAdmin' },
    body.isActive ? 'ENABLE' : 'DISABLE',
    `staff account ${account.username} (${account.role})`
  );
  return NextResponse.json({
    _id: account._id,
    username: account.username,
    role: account.role,
    isActive: account.isActive,
    createdAt: account.createdAt,
  });
});
