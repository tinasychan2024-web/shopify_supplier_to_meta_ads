import { z } from "zod";

import { CurrencyCode } from "./money.js";

export const AdObjective = z.enum([
  "OUTCOME_AWARENESS",
  "OUTCOME_TRAFFIC",
  "OUTCOME_ENGAGEMENT",
  "OUTCOME_LEADS",
  "OUTCOME_SALES",
  "OUTCOME_APP_PROMOTION",
]);
export type AdObjective = z.infer<typeof AdObjective>;

// Phase 5 explicitly states: "Keep paused-by-default enforcement in backend
// domain logic, not only in UI." This enum exposes only PAUSED for MVP creates.
export const AdEffectiveStatus = z.enum(["PAUSED", "ACTIVE"]);
export type AdEffectiveStatus = z.infer<typeof AdEffectiveStatus>;

export const AD_DEFAULT_STATUS: AdEffectiveStatus = "PAUSED";

export const AdJobStatus = z.enum([
  "queued",
  "processing",
  "paused",
  "created",
  "failed",
  "timeout",
]);
export type AdJobStatus = z.infer<typeof AdJobStatus>;

export const AdAttemptStatus = z.enum([
  "started",
  "processing",
  "succeeded",
  "failed",
  "timeout",
]);
export type AdAttemptStatus = z.infer<typeof AdAttemptStatus>;

export const AdTemplate = z.object({
  id: z.string(),
  shopId: z.string(),
  name: z.string().min(1),
  description: z.string(),
  objective: AdObjective,
  targetCountry: z.string().length(2),
  dailyBudgetMinor: z.bigint().positive(),
  currency: CurrencyCode,
  defaultStatus: z.literal("PAUSED"),
  placements: z.array(z.string()),
  targeting: z.unknown(),
  creativeRules: z.unknown(),
  isActive: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type AdTemplate = z.infer<typeof AdTemplate>;

export const AdCreativeDraft = z.object({
  id: z.string(),
  shopId: z.string(),
  productMappingId: z.string(),
  title: z.string().max(255),
  primaryText: z.string().max(2200),
  headline: z.string().max(255),
  description: z.string().max(255),
  imageUrl: z.string().url(),
  destinationUrl: z.string().url(),
  callToAction: z.string(),
  rawPayload: z.unknown(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type AdCreativeDraft = z.infer<typeof AdCreativeDraft>;

export const AdJob = z.object({
  id: z.string(),
  shopId: z.string(),
  productMappingId: z.string(),
  adTemplateId: z.string(),
  status: AdJobStatus,
  payload: z.unknown(),
  retryCount: z.number().int().nonnegative(),
  maxRetries: z.number().int().nonnegative(),
  errorMessage: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type AdJob = z.infer<typeof AdJob>;

export const AdAttempt = z.object({
  id: z.string(),
  adJobId: z.string(),
  attemptNumber: z.number().int().positive(),
  status: AdAttemptStatus,
  request: z.unknown(),
  response: z.unknown(),
  errorCode: z.string().nullable(),
  errorMessage: z.string().nullable(),
  startedAt: z.date(),
  finishedAt: z.date().nullable(),
});
export type AdAttempt = z.infer<typeof AdAttempt>;

export const AdTemplateInput = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(1000).default(""),
  objective: AdObjective,
  targetCountry: z.string().length(2).default("US"),
  dailyBudgetMinor: z.coerce.bigint().refine((v) => v > 0n, { message: "must be positive" }),
  currency: CurrencyCode.default("USD"),
  // Phase 5 only allows PAUSED-by-default templates. The literal is a domain
  // invariant — the API rejects anything else even if forwarded.
  defaultStatus: z.literal("PAUSED").default("PAUSED"),
  placements: z.array(z.string()).default(["AUTOMATIC"]),
  targeting: z.unknown().default({}),
  creativeRules: z.unknown().default({}),
  isActive: z.boolean().default(true),
});
export type AdTemplateInput = z.infer<typeof AdTemplateInput>;

export const AdJobRequestInput = z.object({
  productMappingId: z.string().min(1),
  adTemplateId: z.string().min(1),
  // Caller-supplied creative override; if omitted, ContentPreparation runs
  // against the mapped supplier product.
  creative: z
    .object({
      title: z.string().max(255).optional(),
      primaryText: z.string().max(2200).optional(),
      headline: z.string().max(255).optional(),
      description: z.string().max(255).optional(),
      imageUrl: z.string().url().optional(),
      destinationUrl: z.string().url().optional(),
      callToAction: z.string().optional(),
    })
    .optional(),
  idempotencyKey: z.string().optional(),
});
export type AdJobRequestInput = z.infer<typeof AdJobRequestInput>;

export const ApprovalDecisionInput = z.object({
  reason: z.string().max(500).optional(),
});
export type ApprovalDecisionInput = z.infer<typeof ApprovalDecisionInput>;

export const AdResult = z.object({
  id: z.string(),
  adJobId: z.string(),
  shopId: z.string(),
  campaignId: z.string().nullable(),
  adSetId: z.string().nullable(),
  adCreativeId: z.string().nullable(),
  adId: z.string().nullable(),
  status: z.enum(["paused", "created", "failed", "partial"]),
  errorCode: z.string().nullable(),
  errorMessage: z.string().nullable(),
  rawResponse: z.unknown(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type AdResult = z.infer<typeof AdResult>;
