import { Prisma } from "@prisma/client";
import {
  createAdTemplate,
  deleteAdTemplate,
  getAdJob,
  getAdTemplate,
  listAdJobs,
  listAdTemplates,
  updateAdTemplate,
} from "@ssa/db";
import { AdJobRequestInput, AdTemplateInput } from "@ssa/domain";
import { type FastifyInstance } from "fastify";
import { z } from "zod";

import { type ServerDeps } from "../server.js";
import { createAdJobWithApproval } from "../services/ad-orchestrator.js";
import { requireShopSession } from "../session.js";

export const registerAdRoutes = async (
  app: FastifyInstance,
  deps: ServerDeps,
): Promise<void> => {
  // ----- Templates ----------------------------------------------------------

  app.post("/api/ads/meta/templates", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) return;
    const parsed = AdTemplateInput.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_request", details: parsed.error.issues });
    }
    if (parsed.data.defaultStatus !== "PAUSED") {
      return reply.code(422).send({ error: "default_status_must_be_paused" });
    }
    const created = await createAdTemplate(deps.db, {
      shopId: session.shopId,
      name: parsed.data.name,
      description: parsed.data.description,
      objective: parsed.data.objective,
      targetCountry: parsed.data.targetCountry,
      dailyBudgetMinor: parsed.data.dailyBudgetMinor,
      currency: parsed.data.currency,
      defaultStatus: "PAUSED",
      placements: parsed.data.placements as unknown as Prisma.InputJsonValue,
      targeting: (parsed.data.targeting ?? {}) as Prisma.InputJsonValue,
      creativeRules: (parsed.data.creativeRules ?? {}) as Prisma.InputJsonValue,
      isActive: parsed.data.isActive,
    });
    await deps.audit.write({
      shopId: session.shopId,
      actor: {
        kind: "user",
        id: (req.headers["x-ssa-user-id"] as string | undefined) ?? "dev-merchant",
        label: null,
      },
      action: "ad_template.created",
      entityType: "ad_template",
      entityId: created.id,
      details: { name: created.name, objective: created.objective },
    });
    return reply.code(201).send(created);
  });

  app.get("/api/ads/meta/templates", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) return;
    const items = await listAdTemplates(deps.db, session.shopId);
    return reply.send({ items });
  });

  const IdParams = z.object({ id: z.string().min(1) });

  app.get("/api/ads/meta/templates/:id", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) return;
    const parsed = IdParams.safeParse(req.params);
    if (!parsed.success) return reply.code(400).send({ error: "invalid_request" });
    const tpl = await getAdTemplate(deps.db, session.shopId, parsed.data.id);
    if (!tpl) return reply.code(404).send({ error: "not_found" });
    return reply.send(tpl);
  });

  app.put("/api/ads/meta/templates/:id", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) return;
    const ids = IdParams.safeParse(req.params);
    if (!ids.success) return reply.code(400).send({ error: "invalid_request" });
    const parsed = AdTemplateInput.partial().safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_request", details: parsed.error.issues });
    }
    if (parsed.data.defaultStatus && parsed.data.defaultStatus !== "PAUSED") {
      return reply.code(422).send({ error: "default_status_must_be_paused" });
    }
    const result = await updateAdTemplate(deps.db, session.shopId, ids.data.id, {
      ...parsed.data,
      ...(parsed.data.placements !== undefined
        ? { placements: parsed.data.placements as unknown as Prisma.InputJsonValue }
        : {}),
      ...(parsed.data.targeting !== undefined
        ? { targeting: parsed.data.targeting as Prisma.InputJsonValue }
        : {}),
      ...(parsed.data.creativeRules !== undefined
        ? { creativeRules: parsed.data.creativeRules as Prisma.InputJsonValue }
        : {}),
    });
    if (result.count === 0) return reply.code(404).send({ error: "not_found" });
    await deps.audit.write({
      shopId: session.shopId,
      actor: {
        kind: "user",
        id: (req.headers["x-ssa-user-id"] as string | undefined) ?? "dev-merchant",
        label: null,
      },
      action: "ad_template.updated",
      entityType: "ad_template",
      entityId: ids.data.id,
      details: parsed.data,
    });
    return reply.code(204).send();
  });

  app.delete("/api/ads/meta/templates/:id", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) return;
    const ids = IdParams.safeParse(req.params);
    if (!ids.success) return reply.code(400).send({ error: "invalid_request" });
    const result = await deleteAdTemplate(deps.db, session.shopId, ids.data.id);
    if (result.count === 0) return reply.code(404).send({ error: "not_found" });
    await deps.audit.write({
      shopId: session.shopId,
      actor: {
        kind: "user",
        id: (req.headers["x-ssa-user-id"] as string | undefined) ?? "dev-merchant",
        label: null,
      },
      action: "ad_template.deleted",
      entityType: "ad_template",
      entityId: ids.data.id,
      details: {},
    });
    return reply.code(204).send();
  });

  // ----- Ad jobs ------------------------------------------------------------

  app.post("/api/ads/meta/create", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) return;
    const parsed = AdJobRequestInput.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_request", details: parsed.error.issues });
    }
    try {
      const result = await createAdJobWithApproval(
        { db: deps.db, audit: deps.audit },
        {
          shopId: session.shopId,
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
  });

  app.get("/api/ads/meta/jobs", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) return;
    const items = await listAdJobs(deps.db, session.shopId);
    return reply.send({ items });
  });

  app.get("/api/ads/meta/jobs/:id", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) return;
    const ids = IdParams.safeParse(req.params);
    if (!ids.success) return reply.code(400).send({ error: "invalid_request" });
    const job = await getAdJob(deps.db, session.shopId, ids.data.id);
    if (!job) return reply.code(404).send({ error: "not_found" });
    return reply.send(job);
  });
};
