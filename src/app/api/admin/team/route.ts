import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import StaffAccount from '@/models/StaffAccount';
import SystemAccount from '@/models/SystemAccount';
import { connectToDatabase } from '@/lib/mongoose';
import { hashAdminPassword, getAdminSettingsUsername, isSameOriginRequest } from '@/lib/admin-auth';
import { recordAuditEvent } from '@/lib/audit-log';
import { withErrorHandler } from '@/lib/api-handler';

export const GET = withErrorHandler(async (request: Request) => {
  const username = await getAdminSettingsUsername(request);
  if (!username) return NextResponse.json({ error: 'Enter the Settings PIN to continue.' }, { status: 401 });
  await connectToDatabase();
  const accounts = await StaffAccount.find()
    .select('username role isActive createdAt')
    .sort({ username: 1 })
    .lean();
  return NextResponse.json(accounts);
});

export const POST = withErrorHandler(async (request: Request) => {
  const username = await getAdminSettingsUsername(request);
  if (!username) return NextResponse.json({ error: 'Enter the Settings PIN to continue.' }, { status: 401 });
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return NextResponse.json({ error: 'Staff account details are invalid.' }, { status: 400 });
  }
  const values = body as Record<string, unknown>;
  const accountUsername = typeof values.username === 'string' ? values.username.trim() : '';
  const password = typeof values.password === 'string' ? values.password : '';
  const role = values.role;
  if (!/^[A-Za-z0-9._-]{3,64}$/.test(accountUsername)) {
    return NextResponse.json({ error: 'Username must be 3–64 characters and use letters, numbers, dots, underscores, or hyphens.' }, { status: 400 });
  }
  if (password.length < 4 || password.length > 256) {
    return NextResponse.json({ error: 'Manager passwords must be between 4 and 256 characters.' }, { status: 400 });
  }
  if (role !== 'payrollManager' && role !== 'inventoryManager') {
    return NextResponse.json({ error: 'Choose a payroll or inventory manager role.' }, { status: 400 });
  }

  await connectToDatabase();
  if (
    await SystemAccount.exists({ username: accountUsername }) ||
    await StaffAccount.exists({ username: accountUsername })
  ) {
    return NextResponse.json({ error: 'That username is already in use.' }, { status: 409 });
  }
  const { salt, hash } = hashAdminPassword(password);
  const account = await StaffAccount.create({
    username: accountUsername,
    passwordSalt: salt,
    passwordHash: hash,
    role,
    sessionVersion: randomBytes(16).toString('hex'),
  });
  await recordAuditEvent(
    { accountId: '', username, role: 'systemAdmin' },
    'CREATE',
    `staff account ${account.username} (${account.role})`
  );
  return NextResponse.json({
    _id: account._id,
    username: account.username,
    role: account.role,
    isActive: account.isActive,
    createdAt: account.createdAt,
  }, { status: 201 });
});
