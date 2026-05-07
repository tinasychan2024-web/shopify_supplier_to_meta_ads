import { Prisma } from "@prisma/client";
import {
  createPublishJob,
  getDefaultPublishTarget,
  getProductMappingById,
  getPublishTarget,
  recordJobEvent,
  type DbClient,
} from "@ssa/db";
import {
  asCorrelationId,
  asIdempotencyKey,
  Jobs,
  type PublishChannel,
  type PublishRequestInput,
} from "@ssa/domain";
import { newCorrelationId, type AuditLogWriter } from "@ssa/observability";
import { type JobQueue } from "@ssa/queue";

export interface PublishOrchestratorDeps {
  db: DbClient;
  queue: JobQueue;
  audit: AuditLogWriter;
}

export interface CreatePublishInput {
  shopId: string;
  channel: PublishChannel;
  request: PublishRequestInput;
  actorUserId: string;
}

export interface CreatePublishResult {
  publishJobId: string;
  queueJobId: string;
  correlationId: string;
}

const jobNameFor = (channel: PublishChannel) =>
  channel === "facebook" ? Jobs.MetaPublishFacebook : Jobs.MetaPublishInstagram;

export const createPublish = async (
  deps: PublishOrchestratorDeps,
  input: CreatePublishInput,
): Promise<CreatePublishResult> => {
  // Validate that the mapping belongs to the shop and is imported.
  const mapping = await getProductMappingById(deps.db, input.shopId, input.request.productMappingId);
  if (!mapping) {
    throw Object.assign(new Error("product_mapping_not_found"), { statusCode: 404 });
  }
  if (mapping.status !== "imported") {
    throw Object.assign(new Error("product_not_imported"), { statusCode: 422 });
  }

  // Resolve publish target.
  const target = input.request.publishTargetId
    ? await getPublishTarget(deps.db, input.shopId, input.request.publishTargetId)
    : await getDefaultPublishTarget(deps.db, input.shopId, input.channel);
  if (!target) {
    throw Object.assign(
      new Error(
        input.channel === "facebook"
          ? "no_facebook_publish_target_configured"
          : "no_instagram_publish_target_configured",
      ),
      { statusCode: 422 },
    );
  }

  const correlationId = newCorrelationId();
  const idempotencyKey =
    input.request.idempotencyKey ??
    `publish:${input.channel}:${input.shopId}:${input.request.productMappingId}:${Date.now()}`;

  const payload = {
    correlationId,
    shopId: input.shopId,
    idempotencyKey,
    attempt: 0,
    channel: input.channel,
    productMappingId: input.request.productMappingId,
    publishTargetId: target.id,
    captionOverride: input.request.caption ?? null,
    imageUrlOverride: input.request.imageUrl ?? null,
  };

  const job = await createPublishJob(deps.db, {
    shopId: input.shopId,
    channel: input.channel,
    payload: payload as unknown as Prisma.InputJsonValue,
  });

  const enrichedPayload = {
    ...payload,
    publishJobId: job.id,
    correlationId: asCorrelationId(correlationId),
    idempotencyKey: asIdempotencyKey(idempotencyKey),
  };

  const queueJobId = await deps.queue.enqueue(jobNameFor(input.channel), enrichedPayload, {
    jobId: idempotencyKey,
  });

  await recordJobEvent(deps.db, {
    jobType: jobNameFor(input.channel),
    jobId: job.id,
    shopId: input.shopId,
    eventName: "publish.queued",
    eventPayload: { correlationId, queueJobId, channel: input.channel } as Prisma.InputJsonValue,
  });

  await deps.audit.write({
    shopId: input.shopId,
    actor: { kind: "user", id: input.actorUserId, label: null },
    action: "publish.requested",
    entityType: "publish_job",
    entityId: job.id,
    details: { channel: input.channel, productMappingId: input.request.productMappingId },
  });

  return { publishJobId: job.id, queueJobId, correlationId };
};
