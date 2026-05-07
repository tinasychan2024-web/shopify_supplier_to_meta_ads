import { listLatestHealth } from "@ssa/db";
import { type FastifyInstance } from "fastify";

import { type ServerDeps } from "../server.js";
import { runConnectionHealth } from "../services/connection-health.js";
import { requireShopSession } from "../session.js";

export const registerSettingsRoutes = async (
  app: FastifyInstance,
  deps: ServerDeps,
): Promise<void> => {
  app.get("/api/settings", async (_r, reply) =>
    reply.code(501).send({ error: "not_implemented" }),
  );
  app.put("/api/settings", async (_r, reply) =>
    reply.code(501).send({ error: "not_implemented" }),
  );

  app.get("/api/settings/connections/health", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) {
      return;
    }
    const items = await listLatestHealth(deps.db, session.shopId);
    return reply.send({ items });
  });

  app.post("/api/settings/connections/validate", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) {
      return;
    }
    const evals = await runConnectionHealth(deps.db, deps.env, session.shopId);
    return reply.send({ items: evals });
  });
};
