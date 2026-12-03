import AuditEvent from '@/models/AuditEvent';
import type { AuthenticatedUser } from '@/lib/admin-auth';

export async function recordAuditEvent(
  actor: AuthenticatedUser,
  action: string,
  resource: string
) {
  await AuditEvent.create({
    actor: actor.username,
    role: actor.role,
    action,
    resource,
  });
}
