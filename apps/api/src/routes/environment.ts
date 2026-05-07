import { listLatestEnvironmentChecks } from "@ssa/db";
import { type FastifyInstance } from "fastify";

import { type ServerDeps } from "../server.js";
import { runEnvironmentCheck } from "../services/environment-check.js";
import { requireShopSession } from "../session.js";

export const registerEnvironmentRoutes = async (
  app: FastifyInstance,
  deps: ServerDeps,
): Promise<void> => {
  app.get("/api/environment/checks", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) return;
    const env =
      deps.env.NODE_ENV === "production" ? ("production" as const) : ("local" as const);
    const items = await listLatestEnvironmentChecks(deps.db, session.shopId, env);
    return reply.send({ environment: env, items });
  });

  app.post("/api/environment/checks/run", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) return;
    const items = await runEnvironmentCheck(deps.db, deps.env, session.shopId);
    await deps.audit.write({
      shopId: session.shopId,
      actor: {
        kind: "user",
        id: (req.headers["x-ssa-user-id"] as string | undefined) ?? "dev-operator",
        label: null,
      },
      action: "environment_check.run",
      entityType: "environment_check",
      entityId: deps.env.NODE_ENV,
      details: { count: items.length },
    });
    return reply.send({ items });
  });
};
