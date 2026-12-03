import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import SystemAccount from '@/models/SystemAccount';
import { connectToDatabase } from '@/lib/mongoose';
import {
  ADMIN_SETTINGS_PIN_COOKIE,
  ADMIN_SETTINGS_PIN_MAX_AGE,
  createAdminSettingsPinSession,
  getAdminSettingsUsername,
  getAdminUsername,
  isSameOriginRequest,
} from '@/lib/admin-auth';
import { DEFAULT_ADMIN_PIN, hashAdminPin, isValidAdminPin, verifyAdminPin } from '@/lib/admin-pin';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { recordAuditEvent } from '@/lib/audit-log';

function issueSettingsPinCookie(
  response: NextResponse,
  account: {
    _id: { toString(): string };
    sessionVersion: string;
    pinVersion: string;
  }
) {
  response.cookies.set(
    ADMIN_SETTINGS_PIN_COOKIE,
    createAdminSettingsPinSession(
      account._id.toString(),
      account.sessionVersion,
      account.pinVersion
    ),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: ADMIN_SETTINGS_PIN_MAX_AGE,
    }
  );
  return response;
}

export const POST = withErrorHandler(async (request: Request) => {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const body = await request.json();
  const action = body?.action;
  if (action !== 'verify' && action !== 'change') {
    throw new ApiError('Choose a valid PIN action.', 400);
  }

  const username = action === 'verify'
    ? await getAdminUsername(request)
    : await getAdminSettingsUsername(request);
  if (!username) return NextResponse.json({ error: 'Admin login required.' }, { status: 401 });

  await connectToDatabase();
  const account = await SystemAccount.findOne({ key: 'admin', username });
  if (!account) return NextResponse.json({ error: 'System account not found.' }, { status: 404 });

  if (!account.pinHash || !account.pinSalt) {
    const defaultPin = hashAdminPin(DEFAULT_ADMIN_PIN);
    account.pinHash = defaultPin.hash;
    account.pinSalt = defaultPin.salt;
    account.pinVersion = defaultPin.version;
    await account.save();
  } else if (!account.pinVersion) {
    account.pinVersion = randomBytes(16).toString('hex');
    await account.save();
  }

  if (action === 'verify') {
    if (!isValidAdminPin(body.pin)) {
      throw new ApiError('Enter your 4-digit Settings PIN.', 400);
    }
    if (!verifyAdminPin(body.pin, account.pinSalt, account.pinHash)) {
      return NextResponse.json({ error: 'Incorrect Settings PIN.' }, { status: 401 });
    }
    return issueSettingsPinCookie(NextResponse.json({ verified: true }), account);
  }

  const currentPin = body.currentPin;
  const newPin = body.newPin;
  if (!isValidAdminPin(currentPin) || !isValidAdminPin(newPin)) {
    throw new ApiError('Current and new PINs must each be 4 digits.', 400);
  }
  if (!verifyAdminPin(currentPin, account.pinSalt, account.pinHash)) {
    return NextResponse.json({ error: 'Current Settings PIN is incorrect.' }, { status: 401 });
  }

  const updatedPin = hashAdminPin(newPin);
  account.pinHash = updatedPin.hash;
  account.pinSalt = updatedPin.salt;
  account.pinVersion = updatedPin.version;
  await account.save();
  await recordAuditEvent(
    { accountId: account._id.toString(), username, role: 'systemAdmin' },
    'UPDATE',
    'Settings PIN'
  );

  return issueSettingsPinCookie(NextResponse.json({ updated: true }), account);
});
