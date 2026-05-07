import { z } from "zod";

import { SupplierCode } from "./supplier.js";

export const InventoryAlertType = z.enum([
  "out_of_stock",
  "price_changed",
  "shipping_risk",
  "unavailable",
]);
export type InventoryAlertType = z.infer<typeof InventoryAlertType>;

export const InventoryAlertSeverity = z.enum(["low", "medium", "high"]);
export type InventoryAlertSeverity = z.infer<typeof InventoryAlertSeverity>;

export const InventoryAlert = z.object({
  id: z.string(),
  shopId: z.string(),
  supplierCode: SupplierCode,
  supplierProductId: z.string(),
  productMappingId: z.string().nullable(),
  alertType: InventoryAlertType,
  severity: InventoryAlertSeverity,
  message: z.string(),
  resolvedAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type InventoryAlert = z.infer<typeof InventoryAlert>;
