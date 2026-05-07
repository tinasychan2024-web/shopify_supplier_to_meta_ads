import { type FastifyInstance } from "fastify";

import { type ServerDeps } from "../server.js";

export const registerMetaWebhookRoutes = async (
  app: FastifyInstance,
  _deps: ServerDeps,
): Promise<void> => {
  // Meta webhook subscriptions are wired up alongside ads/publish in later phases.
  app.post("/webhooks/meta/status", async (_req, reply) =>
    reply.code(501).send({ error: "not_implemented" }),
  );
};
