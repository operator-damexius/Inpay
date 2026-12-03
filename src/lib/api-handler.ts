import { NextResponse } from 'next/server';
import type { AuthenticatedUser } from '@/lib/admin-auth';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function withErrorHandler<TArgs extends unknown[]>(
  handler: (...args: TArgs) => Promise<NextResponse>
) {
  return async (...args: TArgs): Promise<NextResponse> => {
    try {
      const request = args[0];
      const pathname = request instanceof Request ? new URL(request.url).pathname : '';
      const isWithin = (prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);
      const requiredRole = request instanceof Request
        ? isWithin('/api/inventory')
          ? 'inventoryManager'
          : isWithin('/api/payroll') || isWithin('/api/employee-accounts')
            ? 'payrollManager'
            : null
        : null;
      let actor: AuthenticatedUser | null = null;
      if (request instanceof Request && requiredRole) {
        const { getAuthenticatedUser } = await import('@/lib/admin-auth');
        actor = await getAuthenticatedUser(request);
        if (!actor) {
          return NextResponse.json({ error: 'Admin login required.' }, { status: 401 });
        }
        if (actor.role !== 'systemAdmin' && actor.role !== requiredRole) {
          return NextResponse.json({ error: `A ${requiredRole} account is required.` }, { status: 403 });
        }
      }
      const response = await handler(...args);
      if (
        request instanceof Request &&
        actor &&
        !['GET', 'HEAD', 'OPTIONS'].includes(request.method) &&
        response.status >= 200 &&
        response.status < 300
      ) {
        const { recordAuditEvent } = await import('@/lib/audit-log');
        await recordAuditEvent(actor, request.method, pathname);
      }
      return response;
    } catch (error: unknown) {
      console.error('API Error:', error);
      const message = error instanceof Error ? error.message : 'Internal Server Error';
      return NextResponse.json(
        { error: message },
        { status: error instanceof ApiError ? error.status : 500 }
      );
    }
  };
}
