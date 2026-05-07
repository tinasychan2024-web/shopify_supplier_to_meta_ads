import { listAuditLogs } from "@ssa/db";
import { type FastifyInstance } from "fastify";

import { type ServerDeps } from "../server.js";
import { requireShopSession } from "../session.js";

export const registerAuditRoutes = async (
  app: FastifyInstance,
  deps: ServerDeps,
): Promise<void> => {
  app.get("/api/audit-logs", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) {
      return;
    }
    const limit = Number(
      (req.query as { limit?: string } | undefined)?.limit ?? 200,
    );
    const items = await listAuditLogs(
      deps.db,
      session.shopId,
      Math.min(500, Math.max(1, limit)),
    );
    return reply.send({ items });
  });
};
