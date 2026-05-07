import { Prisma } from "@prisma/client";
import { type AuditLogWriter, type AuditWriteInput } from "@ssa/observability";

import { type DbClient } from "./client.js";

export const createDbAuditWriter = (db: DbClient): AuditLogWriter => ({
  async write(input: AuditWriteInput): Promise<void> {
    await db.auditLog.create({
      data: {
        shopId: input.shopId,
        actorKind: input.actor.kind,
        actorId: input.actor.id,
        actorLabel: input.actor.label,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        details:
          input.details === undefined
            ? Prisma.JsonNull
            : (input.details as Prisma.InputJsonValue),
      },
    });
  },
});
