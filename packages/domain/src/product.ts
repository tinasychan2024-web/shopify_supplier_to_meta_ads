import { z } from "zod";

import { Money } from "./money.js";
import { SupplierCode } from "./supplier.js";

export const ShopifyProductStatus = z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]);
export type ShopifyProductStatus = z.infer<typeof ShopifyProductStatus>;

export const ShopifyVariant = z.object({
  id: z.string(),
  shopifyVariantGid: z.string(),
  sku: z.string().nullable(),
  price: Money,
  inventoryQuantity: z.number().int().nullable(),
});
export type ShopifyVariant = z.infer<typeof ShopifyVariant>;

export const ShopifyProduct = z.object({
  id: z.string(),
  shopId: z.string(),
  shopifyProductGid: z.string(),
  title: z.string(),
  status: ShopifyProductStatus,
  variants: z.array(ShopifyVariant),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type ShopifyProduct = z.infer<typeof ShopifyProduct>;

export const ProductMappingStatus = z.enum([
  "imported",
  "pending_import",
  "out_of_sync",
  "supplier_unavailable",
  "removed",
]);
export type ProductMappingStatus = z.infer<typeof ProductMappingStatus>;

export const ProductMapping = z.object({
  id: z.string(),
  shopId: z.string(),
  supplierCode: SupplierCode,
  supplierProductId: z.string(),
  shopifyProductId: z.string(),
  shopifyProductGid: z.string(),
  status: ProductMappingStatus,
  lastSyncedAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type ProductMapping = z.infer<typeof ProductMapping>;
