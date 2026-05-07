import { Prisma } from "@prisma/client";
import {
  createImportJob,
  getDefaultPricingRule,
  getPricingRule,
  recordJobEvent,
  type DbClient,
} from "@ssa/db";
import {
  type ImportRequestInput,
  Jobs,
  asCorrelationId,
  asIdempotencyKey,
  type ShopifyProductImportPayload,
} from "@ssa/domain";
import { newCorrelationId, type AuditLogWriter } from "@ssa/observability";
import { type JobQueue } from "@ssa/queue";

export interface ImportOrchestratorDeps {
  db: DbClient;
  queue: JobQueue;
  audit: AuditLogWriter;
}

export interface CreateImportInput {
  shopId: string;
  request: ImportRequestInput;
  actorUserId: string;
}

export interface CreateImportResult {
  importJobId: string;
  queueJobId: string;
  correlationId: string;
}

export const createImport = async (
  deps: ImportOrchestratorDeps,
  input: CreateImportInput,
): Promise<CreateImportResult> => {
  const rule = input.request.pricingRuleId
    ? await getPricingRule(deps.db, input.shopId, input.request.pricingRuleId)
    : await getDefaultPricingRule(deps.db, input.shopId);
  if (!rule) {
    throw Object.assign(new Error("no pricing rule configured"), { statusCode: 422 });
  }

  const correlationId = newCorrelationId();
  const idempotencyKey =
    input.request.idempotencyKey ??
    `import:${input.shopId}:${input.request.supplierCode}:${input.request.supplierProductId}`;

  const payload: ShopifyProductImportPayload = {
    correlationId: asCorrelationId(correlationId),
    shopId: input.shopId,
    idempotencyKey: asIdempotencyKey(idempotencyKey),
    attempt: 0,
    productMappingDraftId: "",
    supplierCode: input.request.supplierCode,
    supplierProductId: input.request.supplierProductId,
    pricingRuleId: rule.id,
    initialStatus: input.request.initialStatus,
  };

  const job = await createImportJob(deps.db, {
    shopId: input.shopId,
    supplierCode: input.request.supplierCode,
    supplierProductId: input.request.supplierProductId,
    pricingRuleId: rule.id,
    initialStatus: input.request.initialStatus,
    payload: payload as unknown as Prisma.InputJsonValue,
  });

  // Tag payload with the persisted ImportJob.id so the worker can update it.
  const enrichedPayload = { ...payload, importJobId: job.id };

  const queueJobId = await deps.queue.enqueue(Jobs.ShopifyProductImport, enrichedPayload, {
    jobId: idempotencyKey,
  });

  await recordJobEvent(deps.db, {
    jobType: Jobs.ShopifyProductImport,
    jobId: job.id,
    shopId: input.shopId,
    eventName: "import.queued",
    eventPayload: { correlationId, queueJobId } as Prisma.InputJsonValue,
  });

  await deps.audit.write({
    shopId: input.shopId,
    actor: { kind: "user", id: input.actorUserId, label: null },
    action: "import.requested",
    entityType: "supplier_product",
    entityId: `${input.request.supplierCode}/${input.request.supplierProductId}`,
    details: {
      importJobId: job.id,
      pricingRuleId: rule.id,
      initialStatus: input.request.initialStatus,
    },
  });

  return { importJobId: job.id, queueJobId, correlationId };
};
