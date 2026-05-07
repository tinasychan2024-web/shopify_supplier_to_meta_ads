import { type FastifyInstance } from "fastify";

import { type ServerDeps } from "../server.js";

export const registerAuthRoutes = async (
  app: FastifyInstance,
  _deps: ServerDeps,
): Promise<void> => {
  // Phase 3 will implement these. Phase 2 returns 501 with a clear message.
  const notImpl = async (): Promise<{ error: string }> => ({ error: "not_implemented" });

  app.get("/api/session", async (_req, reply) => reply.code(501).send(await notImpl()));
  app.get("/auth/shopify/install", async (_req, reply) => reply.code(501).send(await notImpl()));
  app.get("/auth/shopify/callback", async (_req, reply) => reply.code(501).send(await notImpl()));
  app.get("/auth/meta/connect", async (_req, reply) => reply.code(501).send(await notImpl()));
  app.get("/auth/meta/callback", async (_req, reply) => reply.code(501).send(await notImpl()));
};
