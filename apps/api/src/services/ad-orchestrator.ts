import { Prisma } from "@prisma/client";
import {
  createAdJob,
  createApprovalRequest,
  getAdTemplate,
  getProductMappingById,
  recordJobEvent,
  type DbClient,
} from "@ssa/db";
import {
  type AdJobRequestInput,
  asCorrelationId,
  asIdempotencyKey,
  Jobs,
} from "@ssa/domain";
import { newCorrelationId, type AuditLogWriter } from "@ssa/observability";

export interface AdOrchestratorDeps {
  db: DbClient;
  audit: AuditLogWriter;
}

export interface CreateAdJobInputApi {
  shopId: string;
  request: AdJobRequestInput;
  actorUserId: string;
}

export interface CreateAdJobResult {
  adJobId: string;
  approvalRequestId: string;
  correlationId: string;
}

// Phase 5 contract: creating an ad never enqueues immediately. It creates an
// AdJob in `queued` status and a pending ApprovalRequest. Only the approval
// service (after approve) enqueues `meta.ad.create`. This is the in-code
// expression of "paused-by-default + approval gating".
export const createAdJobWithApproval = async (
  deps: AdOrchestratorDeps,
  input: CreateAdJobInputApi,
): Promise<CreateAdJobResult> => {
  const mapping = await getProductMappingById(deps.db, input.shopId, input.request.productMappingId);
  if (!mapping) {
    throw Object.assign(new Error("product_mapping_not_found"), { statusCode: 404 });
  }
  if (mapping.status !== "imported") {
    throw Object.assign(new Error("product_not_imported"), { statusCode: 422 });
  }

  const template = await getAdTemplate(deps.db, input.shopId, input.request.adTemplateId);
  if (!template) {
    throw Object.assign(new Error("ad_template_not_found"), { statusCode: 404 });
  }
  if (!template.isActive) {
    throw Object.assign(new Error("ad_template_inactive"), { statusCode: 422 });
  }
  if (template.defaultStatus !== "PAUSED") {
    throw Object.assign(new Error("ad_template_default_status_must_be_paused"), {
      statusCode: 422,
    });
  }

  const correlationId = newCorrelationId();
  const idempotencyKey =
    input.request.idempotencyKey ??
    `ad-create:${input.shopId}:${input.request.productMappingId}:${input.request.adTemplateId}:${Date.now()}`;

  const payload = {
    correlationId: asCorrelationId(correlationId),
    shopId: input.shopId,
    idempotencyKey: asIdempotencyKey(idempotencyKey),
    attempt: 0,
    productMappingId: input.request.productMappingId,
    adTemplateId: input.request.adTemplateId,
    creativeOverride: input.request.creative ?? null,
  };

  const job = await createAdJob(deps.db, {
    shopId: input.shopId,
    productMappingId: input.request.productMappingId,
    adTemplateId: input.request.adTemplateId,
    payload: payload as unknown as Prisma.InputJsonValue,
  });

  const approval = await createApprovalRequest(deps.db, {
    shopId: input.shopId,
    entityType: "ad_job",
    entityId: job.id,
    requestedByUserId: input.actorUserId,
  });

  await recordJobEvent(deps.db, {
    jobType: Jobs.MetaAdCreate,
    jobId: job.id,
    shopId: input.shopId,
    eventName: "ad_job_created",
    eventPayload: { correlationId, approvalRequestId: approval.id } as Prisma.InputJsonValue,
  });
  await recordJobEvent(deps.db, {
    jobType: Jobs.MetaAdCreate,
    jobId: job.id,
    shopId: input.shopId,
    eventName: "approval_pending",
    eventPayload: { approvalRequestId: approval.id } as Prisma.InputJsonValue,
  });
  await deps.audit.write({
    shopId: input.shopId,
    actor: { kind: "user", id: input.actorUserId, label: null },
    action: "ad_job.created",
    entityType: "ad_job",
    entityId: job.id,
    details: { templateId: input.request.adTemplateId, approvalRequestId: approval.id },
  });
  await deps.audit.write({
    shopId: input.shopId,
    actor: { kind: "user", id: input.actorUserId, label: null },
    action: "approval.requested",
    entityType: "approval_request",
    entityId: approval.id,
    details: { entityType: "ad_job", entityId: job.id },
  });

  return { adJobId: job.id, approvalRequestId: approval.id, correlationId };
};
