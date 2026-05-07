import { Prisma } from "@prisma/client";
import { listInventoryAlerts, recordJobEvent } from "@ssa/db";
import {
  asCorrelationId,
  asIdempotencyKey,
  type InventorySyncPayload,
  Jobs,
  SupplierCode,
} from "@ssa/domain";
import { newCorrelationId } from "@ssa/observability";
import { type FastifyInstance } from "fastify";
import { z } from "zod";

import { type ServerDeps } from "../server.js";
import { requireShopSession } from "../session.js";

const SyncRequest = z.object({
  supplierCode: SupplierCode,
  supplierProductIds: z.array(z.string().min(1)).optional(),
});

export const registerInventoryRoutes = async (
  app: FastifyInstance,
  deps: ServerDeps,
): Promise<void> => {
  app.post("/api/inventory/sync", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) {
      return;
    }
    const parsed = SyncRequest.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_request", details: parsed.error.issues });
    }
    if (!deps.registry.has(parsed.data.supplierCode)) {
      return reply.code(422).send({ error: "supplier_not_enabled" });
    }
    const correlationId = newCorrelationId();
    const idempotencyKey = `inventory-sync:${session.shopId}:${parsed.data.supplierCode}:${Date.now()}`;
    const payload: InventorySyncPayload = {
      correlationId: asCorrelationId(correlationId),
      shopId: session.shopId,
      idempotencyKey: asIdempotencyKey(idempotencyKey),
      attempt: 0,
      supplierCode: parsed.data.supplierCode,
      ...(parsed.data.supplierProductIds === undefined
        ? {}
        : { supplierProductIds: parsed.data.supplierProductIds }),
    };
    const queueJobId = await deps.queue.enqueue(Jobs.InventorySync, payload, {
      jobId: idempotencyKey,
    });
    await recordJobEvent(deps.db, {
      jobType: Jobs.InventorySync,
      jobId: queueJobId,
      shopId: session.shopId,
      eventName: "inventory.sync.requested",
      eventPayload: { supplierCode: parsed.data.supplierCode } as Prisma.InputJsonValue,
    });
    await deps.audit.write({
      shopId: session.shopId,
      actor: {
        kind: "user",
        id: (req.headers["x-ssa-user-id"] as string | undefined) ?? "dev-merchant",
        label: null,
      },
      action: "inventory.sync.requested",
      entityType: "supplier_connection",
      entityId: parsed.data.supplierCode,
      details: { correlationId, queueJobId },
    });
    return reply.code(202).send({ correlationId, queueJobId });
  });

  app.get("/api/inventory/alerts", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) {
      return;
    }
    const resolvedQ = (req.query as { resolved?: string } | undefined)?.resolved;
    const filter =
      resolvedQ === "true"
        ? { resolved: true }
        : resolvedQ === "false"
          ? { resolved: false }
          : {};
    const items = await listInventoryAlerts(deps.db, session.shopId, filter);
    return reply.send({ items });
  });
};
