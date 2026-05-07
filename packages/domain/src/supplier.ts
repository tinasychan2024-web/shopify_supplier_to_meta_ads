import { z } from "zod";

import { Money } from "./money.js";

export const SupplierCode = z.enum([
  "mock",
  "cj",
  "spocket",
  "autods",
  "zendrop",
  "aliexpress",
]);
export type SupplierCode = z.infer<typeof SupplierCode>;

export const SupplierConnectionStatus = z.enum([
  "pending",
  "connected",
  "invalid_credentials",
  "disabled",
]);
export type SupplierConnectionStatus = z.infer<typeof SupplierConnectionStatus>;

export const SupplierConnection = z.object({
  id: z.string(),
  shopId: z.string(),
  supplierCode: SupplierCode,
  status: SupplierConnectionStatus,
  lastSyncedAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type SupplierConnection = z.infer<typeof SupplierConnection>;

export const SupplierMediaKind = z.enum(["image", "video"]);
export type SupplierMediaKind = z.infer<typeof SupplierMediaKind>;

export const SupplierProductMedia = z.object({
  url: z.string().url(),
  kind: SupplierMediaKind,
  position: z.number().int().nonnegative(),
});
export type SupplierProductMedia = z.infer<typeof SupplierProductMedia>;

export const SupplierVariant = z.object({
  supplierVariantId: z.string(),
  sku: z.string().nullable(),
  title: z.string(),
  baseCost: Money,
  optionValues: z.record(z.string(), z.string()),
  inStock: z.boolean(),
});
export type SupplierVariant = z.infer<typeof SupplierVariant>;

export const SupplierProduct = z.object({
  supplierCode: SupplierCode,
  supplierProductId: z.string(),
  title: z.string(),
  description: z.string(),
  brand: z.string().nullable(),
  category: z.string().nullable(),
  tags: z.array(z.string()),
  media: z.array(SupplierProductMedia),
  baseCost: Money,
  variants: z.array(SupplierVariant),
  shipsToCountries: z.array(z.string().length(2)),
  estimatedShipDaysByCountry: z.record(z.string().length(2), z.number().int().positive()),
  rawPayload: z.unknown(),
});
export type SupplierProduct = z.infer<typeof SupplierProduct>;

export const SupplierSearchQuery = z.object({
  text: z.string().min(1).max(200),
  supplierCodes: z.array(SupplierCode).optional(),
  shipsTo: z.string().length(2).optional(),
  page: z.number().int().positive().default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});
export type SupplierSearchQuery = z.infer<typeof SupplierSearchQuery>;

export const InventorySnapshot = z.object({
  supplierCode: SupplierCode,
  supplierProductId: z.string(),
  supplierVariantId: z.string().nullable(),
  inStock: z.boolean(),
  baseCost: Money.nullable(),
  observedAt: z.date(),
});
export type InventorySnapshot = z.infer<typeof InventorySnapshot>;

export const SupplierOrderInput = z.object({
  shopId: z.string(),
  shopifyOrderId: z.string(),
  items: z.array(
    z.object({
      supplierProductId: z.string(),
      supplierVariantId: z.string(),
      quantity: z.number().int().positive(),
    }),
  ),
  shippingAddress: z.object({
    name: z.string(),
    line1: z.string(),
    line2: z.string().optional(),
    city: z.string(),
    region: z.string(),
    postalCode: z.string(),
    country: z.string().length(2),
  }),
});
export type SupplierOrderInput = z.infer<typeof SupplierOrderInput>;

export const SupplierOrderResult = z.object({
  supplierOrderId: z.string(),
  acceptedAt: z.date(),
  totalCharged: Money.nullable(),
});
export type SupplierOrderResult = z.infer<typeof SupplierOrderResult>;

export const TrackingResult = z.object({
  carrier: z.string().nullable(),
  trackingNumber: z.string().nullable(),
  trackingUrl: z.string().url().nullable(),
  shippedAt: z.date().nullable(),
});
export type TrackingResult = z.infer<typeof TrackingResult>;
