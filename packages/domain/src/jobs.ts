import { z } from "zod";

import { SupplierCode } from "./supplier.js";

// Single source of truth for queue/job names. Workers MUST register
// processors using these constants and never magic strings.
export const Jobs = {
  ShopifyProductImport: "shopify.product.import",
  ShopifyWebhookProcess: "shopify.webhook.process",
  MetaPublishFacebook: "meta.publish.facebook",
  MetaPublishInstagram: "meta.publish.instagram",
  MetaAdCreate: "meta.ad.create",
  InventorySync: "inventory.sync",
  TrackingSync: "tracking.sync",
  DeadLetterReplay: "dead-letter.replay",
} as const;

export type JobName = (typeof Jobs)[keyof typeof Jobs];

// Common envelope. Every job payload extends this so workers can rely on
// correlation/idempotency without per-job wiring.
export const JobEnvelope = z.object({
  correlationId: z.string(),
  shopId: z.string(),
  idempotencyKey: z.string(),
  attempt: z.number().int().nonnegative(),
});
export type JobEnvelope = z.infer<typeof JobEnvelope>;

const withEnvelope = <T extends z.ZodRawShape>(shape: T) =>
  JobEnvelope.extend(shape);

export const ShopifyProductImportPayload = withEnvelope({
  productMappingDraftId: z.string(),
  supplierCode: SupplierCode,
  supplierProductId: z.string(),
  pricingRuleId: z.string(),
  initialStatus: z.enum(["DRAFT", "ACTIVE"]).default("DRAFT"),
});
export type ShopifyProductImportPayload = z.infer<typeof ShopifyProductImportPayload>;

export const ShopifyWebhookProcessPayload = withEnvelope({
  topic: z.string(),
  shopDomain: z.string(),
  payload: z.unknown(),
});
export type ShopifyWebhookProcessPayload = z.infer<typeof ShopifyWebhookProcessPayload>;

export const MetaPublishPayload = withEnvelope({
  publishJobId: z.string(),
});
export type MetaPublishPayload = z.infer<typeof MetaPublishPayload>;

export const MetaAdCreatePayload = withEnvelope({
  adJobId: z.string(),
});
export type MetaAdCreatePayload = z.infer<typeof MetaAdCreatePayload>;

export const InventorySyncPayload = withEnvelope({
  supplierCode: SupplierCode,
  supplierProductIds: z.array(z.string()).optional(),
});
export type InventorySyncPayload = z.infer<typeof InventorySyncPayload>;

export const TrackingSyncPayload = withEnvelope({
  supplierOrderId: z.string(),
});
export type TrackingSyncPayload = z.infer<typeof TrackingSyncPayload>;

export const DeadLetterReplayPayload = withEnvelope({
  originalJob: z.string(),
  originalPayload: z.unknown(),
});
export type DeadLetterReplayPayload = z.infer<typeof DeadLetterReplayPayload>;
