import { getImportJob, listImportJobs, listJobEventsForJob } from "@ssa/db";
import { ImportRequestInput, Jobs } from "@ssa/domain";
import { type FastifyInstance } from "fastify";
import { z } from "zod";

import { type ServerDeps } from "../server.js";
import { createImport } from "../services/import-orchestrator.js";
import { requireShopSession } from "../session.js";

export const registerImportRoutes = async (
  app: FastifyInstance,
  deps: ServerDeps,
): Promise<void> => {
  app.post("/api/imports/shopify", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) {
      return;
    }
    const parsed = ImportRequestInput.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_request", details: parsed.error.issues });
    }
    if (!deps.registry.has(parsed.data.supplierCode)) {
      return reply.code(422).send({ error: "supplier_not_enabled" });
    }
    try {
      const result = await createImport(
        { db: deps.db, queue: deps.queue, audit: deps.audit },
        {
          shopId: session.shopId,
          request: parsed.data,
          actorUserId:
            (req.headers["x-ssa-user-id"] as string | undefined) ?? "dev-merchant",
        },
      );
      return reply.code(202).send({
        importJobId: result.importJobId,
        queueJobId: result.queueJobId,
        correlationId: result.correlationId,
      });
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode ?? 500;
      return reply.code(status).send({ error: (err as Error).message });
    }
  });

  app.get("/api/imports", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) {
      return;
    }
    const limit = Number(
      (req.query as { limit?: string } | undefined)?.limit ?? 50,
    );
    const jobs = await listImportJobs(deps.db, session.shopId, Math.min(200, Math.max(1, limit)));
    return reply.send({ items: jobs });
  });

  const IdParams = z.object({ id: z.string().min(1) });

  app.get("/api/imports/:id", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) {
      return;
    }
    const parsed = IdParams.safeParse(req.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const job = await getImportJob(deps.db, session.shopId, parsed.data.id);
    if (!job) {
      return reply.code(404).send({ error: "not_found" });
    }
    const events = await listJobEventsForJob(
      deps.db,
      session.shopId,
      Jobs.ShopifyProductImport,
      job.id,
    );
    return reply.send({ job, events });
  });
};
