import { z } from "zod";

export const AuditActor = z.object({
  // Either an authenticated merchant/operator user or a system worker.
  kind: z.enum(["user", "system"]),
  id: z.string(),
  label: z.string().nullable(),
});
export type AuditActor = z.infer<typeof AuditActor>;

export const AuditEntityType = z.enum([
  "shop",
  "supplier_connection",
  "supplier_product",
  "product_mapping",
  "pricing_rule",
  "publish_job",
  "ad_template",
  "ad_job",
  "approval_request",
  "environment_check",
]);
export type AuditEntityType = z.infer<typeof AuditEntityType>;

export const AuditLog = z.object({
  id: z.string(),
  shopId: z.string(),
  actor: AuditActor,
  action: z.string().min(1),
  entityType: AuditEntityType,
  entityId: z.string(),
  details: z.unknown(),
  createdAt: z.date(),
});
export type AuditLog = z.infer<typeof AuditLog>;
