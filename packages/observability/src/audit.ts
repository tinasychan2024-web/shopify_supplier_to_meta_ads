import { type AuditActor, type AuditEntityType } from "@ssa/domain";

export interface AuditWriteInput {
  shopId: string;
  actor: AuditActor;
  action: string;
  entityType: AuditEntityType;
  entityId: string;
  details?: unknown;
}

export interface AuditLogWriter {
  write(input: AuditWriteInput): Promise<void>;
}

// Default no-op writer. Replaced by the DB-backed implementation at app boot.
export const noopAuditWriter: AuditLogWriter = {
  async write(): Promise<void> {
    // intentionally empty
  },
};
