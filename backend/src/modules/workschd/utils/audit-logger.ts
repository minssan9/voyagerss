import { Logger } from '@nestjs/common';

export interface WorkschdAuditEvent {
  action: string;
  entity: 'TEAM' | 'SHOP' | 'TASK' | 'TASK_EMPLOYEE' | 'TEAM_JOIN_REQUEST';
  entityId: number;
  actorId?: number;
  metadata?: Record<string, unknown>;
}

const auditLogger = new Logger('WorkschdAudit');

/**
 * Emits a structured JSON audit record for administrative mutations so operators
 * can trace who created, updated, archived, deleted, or approved resources.
 */
export function logWorkschdAudit(event: WorkschdAuditEvent): void {
  try {
    auditLogger.log(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        ...event,
      }),
    );
  } catch {
    // Never fail a business mutation if structured logging throws
  }
}
