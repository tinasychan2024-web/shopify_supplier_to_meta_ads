import { Prisma } from "@prisma/client";
import {
  getPublishJob,
  listJobEventsForJob,
  listRecentJobEvents,
  recordJobEvent,
  updatePublishJobStatus,
} from "@ssa/db";
import { Jobs } from "@ssa/domain";
import { newCorrelationId } from "@ssa/observability";
import { type FastifyInstance } from "fastify";
import { z } from "zod";

import { type ServerDeps } from "../server.js";
import { requireShopSession } from "../session.js";

export const registerJobRoutes = async (
  app: FastifyInstance,
  deps: ServerDeps,
): Promise<void> => {
  app.get("/api/jobs/recent", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) {
      return;
    }
    const limit = Number(
      (req.query as { limit?: string } | undefined)?.limit ?? 100,
    );
    const events = await listRecentJobEvents(
      deps.db,
      session.shopId,
      Math.min(500, Math.max(1, limit)),
    );
    return reply.send({ items: events });
  });

  const Params = z.object({
    jobType: z.string().min(1),
    jobId: z.string().min(1),
  });

  app.get("/api/jobs/:jobType/:jobId", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) {
      return;
    }
    const parsed = Params.safeParse(req.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const events = await listJobEventsForJob(
      deps.db,
      session.shopId,
      parsed.data.jobType,
      parsed.data.jobId,
    );
    if (events.length === 0) {
      return reply.code(404).send({ error: "not_found" });
    }
    return reply.send({ jobType: parsed.data.jobType, jobId: parsed.data.jobId, events });
  });

  // Retry — publish jobs only for now. Ad-job retries land with Phase 5.
  app.post("/api/jobs/:jobType/:jobId/retry", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) {
      return;
    }
    const parsed = Params.safeParse(req.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    if (
      parsed.data.jobType !== Jobs.MetaPublishFacebook &&
      parsed.data.jobType !== Jobs.MetaPublishInstagram
    ) {
      return reply.code(422).send({ error: "retry_not_supported_for_job_type" });
    }

    const job = await getPublishJob(deps.db, session.shopId, parsed.data.jobId);
    if (!job) {
      return reply.code(404).send({ error: "job_not_found" });
    }
    if (job.status !== "failed" && job.status !== "timeout") {
      return reply.code(422).send({ error: "retry_only_for_failed_or_timeout", currentStatus: job.status });
    }
    if (job.retryCount >= job.maxRetries) {
      return reply.code(422).send({ error: "retry_exhausted", retryCount: job.retryCount });
    }

    const correlationId = newCorrelationId();
    const idempotencyKey = `retry:${parsed.data.jobType}:${job.id}:${job.retryCount + 1}`;
    const payload = {
      ...(job.payload as Record<string, unknown>),
      publishJobId: job.id,
      correlationId,
      idempotencyKey,
      attempt: job.retryCount + 1,
    };
    await updatePublishJobStatus(deps.db, job.id, { status: "queued", errorMessage: null });
    await recordJobEvent(deps.db, {
      jobType: parsed.data.jobType,
      jobId: job.id,
      shopId: session.shopId,
      eventName: "publish.retry",
      eventPayload: { correlationId } as Prisma.InputJsonValue,
    });
    await deps.audit.write({
      shopId: session.shopId,
      actor: {
        kind: "user",
        id: (req.headers["x-ssa-user-id"] as string | undefined) ?? "dev-merchant",
        label: null,
      },
      action: "publish.retry",
      entityType: "publish_job",
      entityId: job.id,
      details: { correlationId },
    });
    const queueJobId = await deps.queue.enqueue(parsed.data.jobType, payload, {
      jobId: idempotencyKey,
    });
    return reply.code(202).send({ jobId: job.id, queueJobId, correlationId });
  });
};
