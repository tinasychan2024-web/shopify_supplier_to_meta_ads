import { z } from "zod";

export const PublishChannel = z.enum(["facebook", "instagram"]);
export type PublishChannel = z.infer<typeof PublishChannel>;

export const PublishStatus = z.enum([
  "queued",
  "processing",
  "published",
  "failed",
  "timeout",
]);
export type PublishStatus = z.infer<typeof PublishStatus>;

export const PublishTarget = z.object({
  id: z.string(),
  shopId: z.string(),
  channel: PublishChannel,
  pageId: z.string().nullable(),
  igUserId: z.string().nullable(),
  isDefault: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type PublishTarget = z.infer<typeof PublishTarget>;

export const PublishJobPayload = z.object({
  shopId: z.string(),
  productMappingId: z.string(),
  channel: PublishChannel,
  publishTargetId: z.string(),
  caption: z.string().min(1).max(2200),
  imageUrl: z.string().url(),
  idempotencyKey: z.string(),
});
export type PublishJobPayload = z.infer<typeof PublishJobPayload>;

export const PublishJob = z.object({
  id: z.string(),
  shopId: z.string(),
  channel: PublishChannel,
  status: PublishStatus,
  payload: PublishJobPayload,
  retryCount: z.number().int().nonnegative(),
  maxRetries: z.number().int().nonnegative(),
  errorMessage: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type PublishJob = z.infer<typeof PublishJob>;

export const PublishAttemptStatus = z.enum([
  "started",
  "processing",
  "succeeded",
  "failed",
  "timeout",
]);
export type PublishAttemptStatus = z.infer<typeof PublishAttemptStatus>;

export const PublishAttempt = z.object({
  id: z.string(),
  publishJobId: z.string(),
  attemptNumber: z.number().int().positive(),
  status: PublishAttemptStatus,
  request: z.unknown(),
  response: z.unknown(),
  errorCode: z.string().nullable(),
  errorMessage: z.string().nullable(),
  startedAt: z.date(),
  finishedAt: z.date().nullable(),
});
export type PublishAttempt = z.infer<typeof PublishAttempt>;

// Caller-supplied input for POST /api/publish/{facebook,instagram}.
// `caption` and `imageUrl` are optional — when omitted the orchestrator runs
// ContentPreparation against the mapped supplier product.
export const PublishRequestInput = z.object({
  productMappingId: z.string().min(1),
  caption: z.string().min(1).max(2200).optional(),
  imageUrl: z.string().url().optional(),
  publishTargetId: z.string().min(1).optional(),
  idempotencyKey: z.string().optional(),
});
export type PublishRequestInput = z.infer<typeof PublishRequestInput>;

export const PublishResult = z.object({
  id: z.string(),
  publishJobId: z.string(),
  shopId: z.string(),
  channel: PublishChannel,
  status: PublishStatus,
  externalPostId: z.string().nullable(),
  externalCreationId: z.string().nullable(),
  errorCode: z.string().nullable(),
  errorMessage: z.string().nullable(),
  rawResponse: z.unknown(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type PublishResult = z.infer<typeof PublishResult>;
