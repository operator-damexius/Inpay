import { NextResponse } from 'next/server';
import SystemAccount from '@/models/SystemAccount';
import { connectToDatabase } from '@/lib/mongoose';
import {
  getAuthenticatedUser,
  isAdminAuthConfigured,
  isAdminBootstrapConfigured,
} from '@/lib/admin-auth';
import StaffAccount from '@/models/StaffAccount';

export async function GET(request: Request) {
  if (!isAdminAuthConfigured()) {
    return NextResponse.json({
      configured: false,
      databaseReady: false,
      authenticated: false,
      username: null,
    });
  }
  try {
    await connectToDatabase();
  } catch {
    return NextResponse.json({
      configured: false,
      databaseReady: false,
      authenticated: false,
      username: null,
      error: 'Cannot reach MongoDB. Configure MONGODB_URI and verify the database is available.',
    }, { status: 503 });
  }
  const [accountExists, staffExists] = await Promise.all([
    SystemAccount.exists({ key: 'admin' }),
    StaffAccount.exists({ isActive: true }),
  ]);
  const configured = Boolean(accountExists || staffExists) || isAdminBootstrapConfigured();
  const user = configured ? await getAuthenticatedUser(request) : null;
  return NextResponse.json({
    configured,
    databaseReady: true,
    authenticated: Boolean(user),
    username: user?.username ?? null,
    role: user?.role ?? null,
  });
}
