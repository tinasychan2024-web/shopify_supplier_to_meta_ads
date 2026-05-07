import { z } from "zod";

import { ShopifyProductStatus } from "./product.js";
import { SupplierCode } from "./supplier.js";

export const ImportJobStatus = z.enum([
  "queued",
  "processing",
  "completed",
  "failed",
  "cancelled",
]);
export type ImportJobStatus = z.infer<typeof ImportJobStatus>;

// Caller-supplied input on POST /api/imports/shopify.
export const ImportRequestInput = z.object({
  supplierCode: SupplierCode,
  supplierProductId: z.string().min(1),
  pricingRuleId: z.string().optional(),
  initialStatus: ShopifyProductStatus.default("DRAFT"),
  idempotencyKey: z.string().optional(),
});
export type ImportRequestInput = z.infer<typeof ImportRequestInput>;

export const ImportJob = z.object({
  id: z.string(),
  shopId: z.string(),
  supplierCode: SupplierCode,
  supplierProductId: z.string(),
  pricingRuleId: z.string(),
  initialStatus: ShopifyProductStatus,
  status: ImportJobStatus,
  retryCount: z.number().int().nonnegative(),
  maxRetries: z.number().int().nonnegative(),
  errorMessage: z.string().nullable(),
  productMappingId: z.string().nullable(),
  shopifyProductId: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type ImportJob = z.infer<typeof ImportJob>;

export const JobEvent = z.object({
  id: z.string(),
  jobType: z.string(),
  jobId: z.string(),
  shopId: z.string(),
  eventName: z.string(),
  eventPayload: z.unknown(),
  createdAt: z.date(),
});
export type JobEvent = z.infer<typeof JobEvent>;
