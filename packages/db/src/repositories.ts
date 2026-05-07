import { Prisma } from "@prisma/client";

import { type DbClient } from "./client.js";

export interface CreateImportJobInput {
  shopId: string;
  supplierCode: Prisma.ImportJobCreateInput["supplierCode"];
  supplierProductId: string;
  pricingRuleId: string;
  initialStatus: Prisma.ImportJobCreateInput["initialStatus"];
  payload: Prisma.InputJsonValue;
  maxRetries?: number;
}

export const createImportJob = async (
  db: DbClient,
  input: CreateImportJobInput,
): Promise<{ id: string }> => {
  const job = await db.importJob.create({
    data: {
      shopId: input.shopId,
      supplierCode: input.supplierCode,
      supplierProductId: input.supplierProductId,
      pricingRuleId: input.pricingRuleId,
      initialStatus: input.initialStatus,
      payload: input.payload,
      maxRetries: input.maxRetries ?? 3,
    },
    select: { id: true },
  });
  return job;
};

export const getImportJob = (db: DbClient, shopId: string, id: string) =>
  db.importJob.findFirst({ where: { id, shopId } });

export const listImportJobs = (db: DbClient, shopId: string, take = 50) =>
  db.importJob.findMany({
    where: { shopId },
    orderBy: { createdAt: "desc" },
    take,
  });

export type ImportJobStatusValue = Prisma.ImportJobUncheckedUpdateInput["status"];

export const updateImportJobStatus = async (
  db: DbClient,
  id: string,
  patch: {
    status?: ImportJobStatusValue;
    errorMessage?: string | null;
    productMappingId?: string | null;
    shopifyProductId?: string | null;
    incrementRetry?: boolean;
  },
): Promise<void> => {
  const data: Prisma.ImportJobUncheckedUpdateInput = {};
  if (patch.status !== undefined) {
    data.status = patch.status;
  }
  if (patch.errorMessage !== undefined) {
    data.errorMessage = patch.errorMessage;
  }
  if (patch.productMappingId !== undefined) {
    data.productMappingId = patch.productMappingId;
  }
  if (patch.shopifyProductId !== undefined) {
    data.shopifyProductId = patch.shopifyProductId;
  }
  if (patch.incrementRetry) {
    data.retryCount = { increment: 1 };
  }
  await db.importJob.update({ where: { id }, data });
};

export interface RecordJobEventInput {
  jobType: string;
  jobId: string;
  shopId: string;
  eventName: string;
  eventPayload?: Prisma.InputJsonValue;
}

export const recordJobEvent = async (
  db: DbClient,
  input: RecordJobEventInput,
): Promise<void> => {
  await db.jobEvent.create({
    data: {
      jobType: input.jobType,
      jobId: input.jobId,
      shopId: input.shopId,
      eventName: input.eventName,
      eventPayload: input.eventPayload ?? Prisma.JsonNull,
    },
  });
};

export const listJobEventsForJob = (
  db: DbClient,
  shopId: string,
  jobType: string,
  jobId: string,
) =>
  db.jobEvent.findMany({
    where: { shopId, jobType, jobId },
    orderBy: { createdAt: "asc" },
  });

export const listRecentJobEvents = (db: DbClient, shopId: string, take = 100) =>
  db.jobEvent.findMany({
    where: { shopId },
    orderBy: { createdAt: "desc" },
    take,
  });

export const listAuditLogs = (db: DbClient, shopId: string, take = 200) =>
  db.auditLog.findMany({
    where: { shopId },
    orderBy: { createdAt: "desc" },
    take,
  });

export const getDefaultPricingRule = (db: DbClient, shopId: string) =>
  db.pricingRule.findFirst({
    where: { shopId, isDefault: true },
    orderBy: { version: "desc" },
  });

export const getPricingRule = (db: DbClient, shopId: string, id: string) =>
  db.pricingRule.findFirst({ where: { id, shopId } });

export const findShopByDomainOrId = (db: DbClient, idOrDomain: string) =>
  db.shop.findFirst({
    where: { OR: [{ id: idOrDomain }, { shopDomain: idOrDomain }] },
  });

export const upsertProductMapping = async (
  db: DbClient,
  input: {
    shopId: string;
    supplierCode: Prisma.ProductMappingCreateInput["supplierCode"];
    supplierProductId: string;
    shopifyProductDbId: string;
  },
): Promise<{ id: string }> => {
  return db.productMapping.upsert({
    where: {
      shopId_supplierCode_supplierProductId: {
        shopId: input.shopId,
        supplierCode: input.supplierCode,
        supplierProductId: input.supplierProductId,
      },
    },
    update: {
      shopifyProductId: input.shopifyProductDbId,
      status: "imported",
      lastSyncedAt: new Date(),
    },
    create: {
      shopId: input.shopId,
      supplierCode: input.supplierCode,
      supplierProductId: input.supplierProductId,
      shopifyProductId: input.shopifyProductDbId,
      status: "imported",
      lastSyncedAt: new Date(),
    },
    select: { id: true },
  });
};

export interface PersistShopifyProductInput {
  shopId: string;
  shopifyProductGid: string;
  title: string;
  status: Prisma.ShopifyProductCreateInput["status"];
  variants: {
    shopifyVariantGid: string;
    sku: string | null;
    priceMinor: bigint;
    currency: Prisma.ShopifyVariantCreateInput["currency"];
  }[];
}

export const persistShopifyProduct = async (
  db: DbClient,
  input: PersistShopifyProductInput,
): Promise<{ id: string }> => {
  const product = await db.shopifyProduct.upsert({
    where: {
      shopId_shopifyProductGid: {
        shopId: input.shopId,
        shopifyProductGid: input.shopifyProductGid,
      },
    },
    update: { title: input.title, status: input.status },
    create: {
      shopId: input.shopId,
      shopifyProductGid: input.shopifyProductGid,
      title: input.title,
      status: input.status,
      variants: {
        create: input.variants.map((v) => ({
          shopifyVariantGid: v.shopifyVariantGid,
          sku: v.sku,
          priceMinor: v.priceMinor,
          currency: v.currency,
        })),
      },
    },
    select: { id: true },
  });
  return product;
};

// ============================================================================
// Phase 4 — publish + inventory + health
// ============================================================================

export interface CreatePublishJobInput {
  shopId: string;
  channel: Prisma.PublishJobCreateInput["channel"];
  payload: Prisma.InputJsonValue;
  maxRetries?: number;
}

export const createPublishJob = async (
  db: DbClient,
  input: CreatePublishJobInput,
): Promise<{ id: string }> => {
  const job = await db.publishJob.create({
    data: {
      shopId: input.shopId,
      channel: input.channel,
      payload: input.payload,
      maxRetries: input.maxRetries ?? 3,
    },
    select: { id: true },
  });
  return job;
};

export const getPublishJob = (db: DbClient, shopId: string, id: string) =>
  db.publishJob.findFirst({
    where: { id, shopId },
    include: { attempts: { orderBy: { attemptNumber: "asc" } }, results: true },
  });

export const listPublishResults = (db: DbClient, shopId: string, take = 100) =>
  db.publishResult.findMany({
    where: { shopId },
    orderBy: { createdAt: "desc" },
    take,
  });

export const getPublishResult = (db: DbClient, shopId: string, id: string) =>
  db.publishResult.findFirst({
    where: { id, shopId },
    include: { job: { include: { attempts: { orderBy: { attemptNumber: "asc" } } } } },
  });

export const updatePublishJobStatus = async (
  db: DbClient,
  id: string,
  patch: {
    status?: Prisma.PublishJobUncheckedUpdateInput["status"];
    errorMessage?: string | null;
    incrementRetry?: boolean;
  },
): Promise<void> => {
  const data: Prisma.PublishJobUncheckedUpdateInput = {};
  if (patch.status !== undefined) {
    data.status = patch.status;
  }
  if (patch.errorMessage !== undefined) {
    data.errorMessage = patch.errorMessage;
  }
  if (patch.incrementRetry) {
    data.retryCount = { increment: 1 };
  }
  await db.publishJob.update({ where: { id }, data });
};

export interface RecordPublishAttemptInput {
  publishJobId: string;
  attemptNumber: number;
  status: Prisma.PublishAttemptCreateInput["status"];
  request?: Prisma.InputJsonValue;
  response?: Prisma.InputJsonValue;
  errorCode?: string | null;
  errorMessage?: string | null;
  finishedAt?: Date | null;
}

export const recordPublishAttempt = async (
  db: DbClient,
  input: RecordPublishAttemptInput,
): Promise<{ id: string }> => {
  const attempt = await db.publishAttempt.upsert({
    where: {
      publishJobId_attemptNumber: {
        publishJobId: input.publishJobId,
        attemptNumber: input.attemptNumber,
      },
    },
    update: {
      status: input.status,
      request: input.request ?? Prisma.JsonNull,
      response: input.response ?? Prisma.JsonNull,
      errorCode: input.errorCode ?? null,
      errorMessage: input.errorMessage ?? null,
      finishedAt: input.finishedAt ?? null,
    },
    create: {
      publishJobId: input.publishJobId,
      attemptNumber: input.attemptNumber,
      status: input.status,
      request: input.request ?? Prisma.JsonNull,
      response: input.response ?? Prisma.JsonNull,
      errorCode: input.errorCode ?? null,
      errorMessage: input.errorMessage ?? null,
      finishedAt: input.finishedAt ?? null,
    },
    select: { id: true },
  });
  return attempt;
};

export interface RecordPublishResultInput {
  publishJobId: string;
  shopId: string;
  channel: Prisma.PublishResultCreateInput["channel"];
  status: Prisma.PublishResultCreateInput["status"];
  externalPostId?: string | null;
  externalCreationId?: string | null;
  containerStatus?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  rawResponse?: Prisma.InputJsonValue;
}

export const recordPublishResult = async (
  db: DbClient,
  input: RecordPublishResultInput,
): Promise<{ id: string }> => {
  const result = await db.publishResult.create({
    data: {
      publishJobId: input.publishJobId,
      shopId: input.shopId,
      channel: input.channel,
      status: input.status,
      externalPostId: input.externalPostId ?? null,
      externalCreationId: input.externalCreationId ?? null,
      containerStatus: input.containerStatus ?? null,
      errorCode: input.errorCode ?? null,
      errorMessage: input.errorMessage ?? null,
      rawResponse: input.rawResponse ?? Prisma.JsonNull,
    },
    select: { id: true },
  });
  return result;
};

export const getDefaultPublishTarget = (
  db: DbClient,
  shopId: string,
  channel: Prisma.PublishTargetWhereInput["channel"],
) =>
  db.publishTarget.findFirst({
    where: { shopId, channel, isDefault: true },
    orderBy: { createdAt: "desc" },
  });

export const getPublishTarget = (db: DbClient, shopId: string, id: string) =>
  db.publishTarget.findFirst({ where: { id, shopId } });

export const upsertDefaultPublishTarget = async (
  db: DbClient,
  input: {
    shopId: string;
    channel: Prisma.PublishTargetCreateInput["channel"];
    pageId?: string | null;
    igUserId?: string | null;
  },
): Promise<{ id: string }> => {
  const existing = await getDefaultPublishTarget(db, input.shopId, input.channel);
  if (existing) {
    await db.publishTarget.update({
      where: { id: existing.id },
      data: { pageId: input.pageId ?? null, igUserId: input.igUserId ?? null },
    });
    return { id: existing.id };
  }
  const created = await db.publishTarget.create({
    data: {
      shopId: input.shopId,
      channel: input.channel,
      pageId: input.pageId ?? null,
      igUserId: input.igUserId ?? null,
      isDefault: true,
    },
    select: { id: true },
  });
  return created;
};

export const getProductMappingById = (db: DbClient, shopId: string, id: string) =>
  db.productMapping.findFirst({
    where: { id, shopId },
    include: { shopifyProduct: true },
  });

// ----- Inventory alerts ------------------------------------------------------

export interface OpenInventoryAlertInput {
  shopId: string;
  supplierCode: Prisma.InventoryAlertCreateInput["supplierCode"];
  supplierProductId: string;
  productMappingId?: string | null;
  alertType: Prisma.InventoryAlertCreateInput["alertType"];
  severity: Prisma.InventoryAlertCreateInput["severity"];
  message: string;
}

export const openInventoryAlert = async (
  db: DbClient,
  input: OpenInventoryAlertInput,
): Promise<{ id: string; created: boolean }> => {
  const existing = await db.inventoryAlert.findFirst({
    where: {
      shopId: input.shopId,
      supplierCode: input.supplierCode,
      supplierProductId: input.supplierProductId,
      alertType: input.alertType,
      resolvedAt: null,
    },
  });
  if (existing) {
    return { id: existing.id, created: false };
  }
  const created = await db.inventoryAlert.create({
    data: {
      shopId: input.shopId,
      supplierCode: input.supplierCode,
      supplierProductId: input.supplierProductId,
      productMappingId: input.productMappingId ?? null,
      alertType: input.alertType,
      severity: input.severity,
      message: input.message,
    },
    select: { id: true },
  });
  return { id: created.id, created: true };
};

export const resolveInventoryAlertsFor = async (
  db: DbClient,
  filter: {
    shopId: string;
    supplierCode: Prisma.InventoryAlertCreateInput["supplierCode"];
    supplierProductId: string;
    alertType: Prisma.InventoryAlertCreateInput["alertType"];
  },
): Promise<number> => {
  const result = await db.inventoryAlert.updateMany({
    where: {
      shopId: filter.shopId,
      supplierCode: filter.supplierCode,
      supplierProductId: filter.supplierProductId,
      alertType: filter.alertType,
      resolvedAt: null,
    },
    data: { resolvedAt: new Date() },
  });
  return result.count;
};

export const listInventoryAlerts = (
  db: DbClient,
  shopId: string,
  filter: { resolved?: boolean } = {},
  take = 200,
) =>
  db.inventoryAlert.findMany({
    where: {
      shopId,
      ...(filter.resolved === undefined
        ? {}
        : filter.resolved
          ? { NOT: { resolvedAt: null } }
          : { resolvedAt: null }),
    },
    orderBy: { createdAt: "desc" },
    take,
  });

// ----- Connection health -----------------------------------------------------

export interface RecordHealthInput {
  shopId: string;
  provider: Prisma.ConnectionHealthSnapshotCreateInput["provider"];
  status: Prisma.ConnectionHealthSnapshotCreateInput["status"];
  summary: string;
  details?: Prisma.InputJsonValue;
}

export const recordHealthSnapshot = async (
  db: DbClient,
  input: RecordHealthInput,
): Promise<void> => {
  await db.connectionHealthSnapshot.create({
    data: {
      shopId: input.shopId,
      provider: input.provider,
      status: input.status,
      summary: input.summary,
      details: input.details ?? Prisma.JsonNull,
    },
  });
};

export const listLatestHealth = async (db: DbClient, shopId: string) => {
  const all = await db.connectionHealthSnapshot.findMany({
    where: { shopId },
    orderBy: { checkedAt: "desc" },
    take: 50,
  });
  const seen = new Set<string>();
  const out: typeof all = [];
  for (const row of all) {
    if (seen.has(row.provider)) {
      continue;
    }
    seen.add(row.provider);
    out.push(row);
  }
  return out;
};

// ============================================================================
// Phase 5 — ad templates, ad jobs, approvals, env checks
// ============================================================================

export interface UpsertAdTemplateInput {
  shopId: string;
  name: string;
  description: string;
  objective: string;
  targetCountry: string;
  dailyBudgetMinor: bigint;
  currency: Prisma.AdTemplateCreateInput["currency"];
  defaultStatus: "PAUSED";
  placements: Prisma.InputJsonValue;
  targeting: Prisma.InputJsonValue;
  creativeRules: Prisma.InputJsonValue;
  isActive: boolean;
}

export const createAdTemplate = (db: DbClient, input: UpsertAdTemplateInput) =>
  db.adTemplate.create({ data: input });

export const updateAdTemplate = (
  db: DbClient,
  shopId: string,
  id: string,
  patch: Partial<UpsertAdTemplateInput>,
) =>
  db.adTemplate.updateMany({
    where: { id, shopId },
    data: patch,
  });

export const deleteAdTemplate = (db: DbClient, shopId: string, id: string) =>
  db.adTemplate.deleteMany({ where: { id, shopId } });

export const listAdTemplates = (db: DbClient, shopId: string) =>
  db.adTemplate.findMany({ where: { shopId }, orderBy: { createdAt: "desc" } });

export const getAdTemplate = (db: DbClient, shopId: string, id: string) =>
  db.adTemplate.findFirst({ where: { id, shopId } });

// --- Ad jobs / attempts / results -------------------------------------------

export interface CreateAdJobRowInput {
  shopId: string;
  productMappingId: string;
  adTemplateId: string;
  payload: Prisma.InputJsonValue;
  maxRetries?: number;
}

export const createAdJob = async (
  db: DbClient,
  input: CreateAdJobRowInput,
): Promise<{ id: string }> => {
  const job = await db.adJob.create({
    data: {
      shopId: input.shopId,
      productMappingId: input.productMappingId,
      adTemplateId: input.adTemplateId,
      payload: input.payload,
      maxRetries: input.maxRetries ?? 3,
    },
    select: { id: true },
  });
  return job;
};

export const getAdJob = (db: DbClient, shopId: string, id: string) =>
  db.adJob.findFirst({
    where: { id, shopId },
    include: {
      attempts: { orderBy: { attemptNumber: "asc" } },
      results: { orderBy: { createdAt: "desc" } },
      template: true,
    },
  });

export const listAdJobs = (db: DbClient, shopId: string, take = 100) =>
  db.adJob.findMany({
    where: { shopId },
    orderBy: { createdAt: "desc" },
    take,
    include: { results: { orderBy: { createdAt: "desc" }, take: 1 } },
  });

export const updateAdJobStatus = async (
  db: DbClient,
  id: string,
  patch: {
    status?: Prisma.AdJobUncheckedUpdateInput["status"];
    errorMessage?: string | null;
    incrementRetry?: boolean;
  },
): Promise<void> => {
  const data: Prisma.AdJobUncheckedUpdateInput = {};
  if (patch.status !== undefined) data.status = patch.status;
  if (patch.errorMessage !== undefined) data.errorMessage = patch.errorMessage;
  if (patch.incrementRetry) data.retryCount = { increment: 1 };
  await db.adJob.update({ where: { id }, data });
};

export interface RecordAdAttemptInput {
  adJobId: string;
  attemptNumber: number;
  status: Prisma.AdAttemptCreateInput["status"];
  request?: Prisma.InputJsonValue;
  response?: Prisma.InputJsonValue;
  errorCode?: string | null;
  errorMessage?: string | null;
  finishedAt?: Date | null;
}

export const recordAdAttempt = async (
  db: DbClient,
  input: RecordAdAttemptInput,
): Promise<{ id: string }> => {
  const attempt = await db.adAttempt.upsert({
    where: {
      adJobId_attemptNumber: {
        adJobId: input.adJobId,
        attemptNumber: input.attemptNumber,
      },
    },
    update: {
      status: input.status,
      request: input.request ?? Prisma.JsonNull,
      response: input.response ?? Prisma.JsonNull,
      errorCode: input.errorCode ?? null,
      errorMessage: input.errorMessage ?? null,
      finishedAt: input.finishedAt ?? null,
    },
    create: {
      adJobId: input.adJobId,
      attemptNumber: input.attemptNumber,
      status: input.status,
      request: input.request ?? Prisma.JsonNull,
      response: input.response ?? Prisma.JsonNull,
      errorCode: input.errorCode ?? null,
      errorMessage: input.errorMessage ?? null,
      finishedAt: input.finishedAt ?? null,
    },
    select: { id: true },
  });
  return attempt;
};

export interface RecordAdResultInput {
  adJobId: string;
  shopId: string;
  status: Prisma.AdResultCreateInput["status"];
  campaignId?: string | null;
  adSetId?: string | null;
  adCreativeId?: string | null;
  adId?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  rawResponse?: Prisma.InputJsonValue;
}

export const recordAdResult = async (
  db: DbClient,
  input: RecordAdResultInput,
): Promise<{ id: string }> => {
  const result = await db.adResult.create({
    data: {
      adJobId: input.adJobId,
      shopId: input.shopId,
      status: input.status,
      campaignId: input.campaignId ?? null,
      adSetId: input.adSetId ?? null,
      adCreativeId: input.adCreativeId ?? null,
      adId: input.adId ?? null,
      errorCode: input.errorCode ?? null,
      errorMessage: input.errorMessage ?? null,
      rawResponse: input.rawResponse ?? Prisma.JsonNull,
    },
    select: { id: true },
  });
  return result;
};

// --- Approvals --------------------------------------------------------------

export interface CreateApprovalInput {
  shopId: string;
  entityType: Prisma.ApprovalRequestCreateInput["entityType"];
  entityId: string;
  requestedByUserId: string;
}

export const createApprovalRequest = (db: DbClient, input: CreateApprovalInput) =>
  db.approvalRequest.create({
    data: {
      shopId: input.shopId,
      entityType: input.entityType,
      entityId: input.entityId,
      requestedByUserId: input.requestedByUserId,
    },
  });

export const getApprovalRequest = (db: DbClient, shopId: string, id: string) =>
  db.approvalRequest.findFirst({ where: { id, shopId } });

export const findPendingApprovalForEntity = (
  db: DbClient,
  shopId: string,
  entityType: Prisma.ApprovalRequestCreateInput["entityType"],
  entityId: string,
) =>
  db.approvalRequest.findFirst({
    where: { shopId, entityType, entityId, status: "pending" },
    orderBy: { createdAt: "desc" },
  });

export const listApprovalRequests = (
  db: DbClient,
  shopId: string,
  status?: "pending" | "approved" | "rejected",
) =>
  db.approvalRequest.findMany({
    where: { shopId, ...(status ? { status } : {}) },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

export const decideApproval = async (
  db: DbClient,
  shopId: string,
  id: string,
  decision: { kind: "approved" | "rejected"; userId: string; reason?: string | null },
): Promise<{ updated: boolean }> => {
  const result = await db.approvalRequest.updateMany({
    where: { id, shopId, status: "pending" },
    data: {
      status: decision.kind,
      reason: decision.reason ?? null,
      ...(decision.kind === "approved"
        ? { approvedByUserId: decision.userId }
        : { rejectedByUserId: decision.userId }),
      decidedAt: new Date(),
    },
  });
  return { updated: result.count > 0 };
};

// --- Environment checks -----------------------------------------------------

export interface RecordEnvCheckInput {
  shopId: string;
  environment: Prisma.EnvironmentCheckCreateInput["environment"];
  provider: Prisma.EnvironmentCheckCreateInput["provider"];
  status: Prisma.EnvironmentCheckCreateInput["status"];
  summary: string;
  details?: Prisma.InputJsonValue;
}

export const recordEnvironmentCheck = async (
  db: DbClient,
  input: RecordEnvCheckInput,
): Promise<{ id: string }> => {
  const row = await db.environmentCheck.create({
    data: {
      shopId: input.shopId,
      environment: input.environment,
      provider: input.provider,
      status: input.status,
      summary: input.summary,
      details: input.details ?? Prisma.JsonNull,
    },
    select: { id: true },
  });
  return row;
};

export const listLatestEnvironmentChecks = async (
  db: DbClient,
  shopId: string,
  environment: "local" | "staging" | "production",
) => {
  const all = await db.environmentCheck.findMany({
    where: { shopId, environment },
    orderBy: { checkedAt: "desc" },
    take: 50,
  });
  const seen = new Set<string>();
  const out: typeof all = [];
  for (const row of all) {
    if (seen.has(row.provider)) continue;
    seen.add(row.provider);
    out.push(row);
  }
  return out;
};
