import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { EMPLOYEE_TASK_SESSION_MAX_AGE_SECONDS } from './employee-task-session-policy';

export const EMPLOYEE_TASK_SESSION_COOKIE = 'inpay_employee_task_session';
export const EMPLOYEE_TASK_SESSION_MAX_AGE = EMPLOYEE_TASK_SESSION_MAX_AGE_SECONDS;

export interface EmployeeTaskSession {
  employeeId: string;
  pinVersion: string;
}

function getSessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

function sign(payload: string, secret: string) {
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

function constantTimeEqual(left: string, right: string) {
  const leftHash = createHash('sha256').update(left).digest();
  const rightHash = createHash('sha256').update(right).digest();
  return timingSafeEqual(leftHash, rightHash);
}

function createSessionToken(employeeId: string, pinVersion: string, secret: string) {
  const expiresAt = Math.floor(Date.now() / 1000) + EMPLOYEE_TASK_SESSION_MAX_AGE;
  const payload = Buffer.from(JSON.stringify({
    employeeId,
    pinVersion,
    expiresAt,
  })).toString('base64url');
  return `${payload}.${sign(payload, secret)}`;
}

export function isEmployeeTaskAuthConfigured() {
  return getSessionSecret() !== null;
}

export function createEmployeeTaskSession(employeeId: string, pinHash: string) {
  const secret = getSessionSecret();
  if (!secret) throw new Error('Admin session secret is not configured.');

  const pinVersion = createHash('sha256').update(pinHash).digest('hex');
  return createSessionToken(employeeId, pinVersion, secret);
}

export function getEmployeeTaskSession(request: Request): EmployeeTaskSession | null {
  const secret = getSessionSecret();
  if (!secret) return null;

  const token = (request.headers.get('cookie') || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${EMPLOYEE_TASK_SESSION_COOKIE}=`))
    ?.slice(EMPLOYEE_TASK_SESSION_COOKIE.length + 1);
  if (!token) return null;

  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra || !constantTimeEqual(signature, sign(payload, secret))) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof parsed !== 'object' || parsed === null) return null;
    const session = parsed as Record<string, unknown>;
    if (
      typeof session.employeeId !== 'string' ||
      typeof session.pinVersion !== 'string' ||
      typeof session.expiresAt !== 'number' ||
      session.expiresAt <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return { employeeId: session.employeeId, pinVersion: session.pinVersion };
  } catch {
    return null;
  }
}

export function refreshEmployeeTaskSession(request: Request) {
  const session = getEmployeeTaskSession(request);
  const secret = getSessionSecret();
  if (!session || !secret) return null;

  return createSessionToken(session.employeeId, session.pinVersion, secret);
}

export function employeeTaskSessionMatchesPin(session: EmployeeTaskSession, pinHash: string) {
  const currentVersion = createHash('sha256').update(pinHash).digest('hex');
  return constantTimeEqual(session.pinVersion, currentVersion);
}
