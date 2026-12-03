import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createEmployeeTaskSession,
  EMPLOYEE_TASK_SESSION_COOKIE,
  EMPLOYEE_TASK_SESSION_MAX_AGE,
  getEmployeeTaskSession,
  refreshEmployeeTaskSession,
} from './employee-task-auth';

const originalSessionSecret = process.env.ADMIN_SESSION_SECRET;

function requestWithToken(token: string) {
  return new Request('http://localhost/api/employee/tasks', {
    headers: { cookie: `${EMPLOYEE_TASK_SESSION_COOKIE}=${token}` },
  });
}

describe('employee task sessions', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-03T00:00:00Z'));
    process.env.ADMIN_SESSION_SECRET = 'test-secret-that-is-at-least-32-characters';
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalSessionSecret === undefined) {
      delete process.env.ADMIN_SESSION_SECRET;
    } else {
      process.env.ADMIN_SESSION_SECRET = originalSessionSecret;
    }
  });

  it('expires an inactive session after the configured timeout', () => {
    const token = createEmployeeTaskSession('employee-1', 'pin-hash');
    const request = requestWithToken(token);

    vi.advanceTimersByTime((EMPLOYEE_TASK_SESSION_MAX_AGE - 1) * 1000);
    expect(getEmployeeTaskSession(request)?.employeeId).toBe('employee-1');

    vi.advanceTimersByTime(1000);
    expect(getEmployeeTaskSession(request)).toBeNull();
  });

  it('refreshes a valid session without changing its employee identity', () => {
    const token = createEmployeeTaskSession('employee-1', 'pin-hash');
    const request = requestWithToken(token);
    vi.advanceTimersByTime(10 * 60 * 1000);

    const refreshedToken = refreshEmployeeTaskSession(request);
    if (!refreshedToken) throw new Error('Expected the active session to refresh.');

    vi.advanceTimersByTime(6 * 60 * 1000);
    expect(getEmployeeTaskSession(request)).toBeNull();
    expect(getEmployeeTaskSession(requestWithToken(refreshedToken))?.employeeId).toBe('employee-1');
  });
});
