import { getPublishResult, listPublishResults } from "@ssa/db";
import { PublishRequestInput } from "@ssa/domain";
import { type FastifyInstance } from "fastify";
import { z } from "zod";

import { type ServerDeps } from "../server.js";
import { createPublish } from "../services/publish-orchestrator.js";
import { requireShopSession } from "../session.js";

export const registerPublishRoutes = async (
  app: FastifyInstance,
  deps: ServerDeps,
): Promise<void> => {
  const submit =
    (channel: "facebook" | "instagram") =>
    async (req: import("fastify").FastifyRequest, reply: import("fastify").FastifyReply) => {
      const session = await requireShopSession(deps.db, req, reply);
      if (!session) {
        return;
      }
      const parsed = PublishRequestInput.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: "invalid_request", details: parsed.error.issues });
      }
      try {
        const result = await createPublish(
          { db: deps.db, queue: deps.queue, audit: deps.audit },
          {
            shopId: session.shopId,
            channel,
            request: parsed.data,
            actorUserId:
              (req.headers["x-ssa-user-id"] as string | undefined) ?? "dev-merchant",
          },
        );
        return reply.code(202).send(result);
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode ?? 500;
        return reply.code(status).send({ error: (err as Error).message });
      }
    };

  app.post("/api/publish/facebook", submit("facebook"));
  app.post("/api/publish/instagram", submit("instagram"));

  app.get("/api/publish/results", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) {
      return;
    }
    const items = await listPublishResults(deps.db, session.shopId);
    return reply.send({ items });
  });

  const IdParams = z.object({ id: z.string().min(1) });

  app.get("/api/publish/results/:id", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) {
      return;
    }
    const parsed = IdParams.safeParse(req.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const result = await getPublishResult(deps.db, session.shopId, parsed.data.id);
    if (!result) {
      return reply.code(404).send({ error: "not_found" });
    }
    return reply.send(result);
  });
};
