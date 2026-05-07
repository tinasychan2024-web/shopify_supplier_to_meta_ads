import { type FastifyInstance } from "fastify";

import { type ServerDeps } from "../server.js";

export const registerHealthRoutes = async (
  app: FastifyInstance,
  deps: ServerDeps,
): Promise<void> => {
  app.get("/health", async () => ({ status: "ok" }));

  app.get("/ready", async (_req, reply) => {
    try {
      await deps.db.$queryRaw`SELECT 1`;
    } catch (err) {
      return reply.code(503).send({ status: "db_unavailable", error: String(err) });
    }
    return reply.send({ status: "ready" });
  });
};
