import { z } from "zod";

export const ApprovalEntityType = z.enum([
  "ad_job",
  "ad_template",
  "publish_job",
]);
export type ApprovalEntityType = z.infer<typeof ApprovalEntityType>;

export const ApprovalStatus = z.enum(["pending", "approved", "rejected"]);
export type ApprovalStatus = z.infer<typeof ApprovalStatus>;

export const ApprovalRequest = z.object({
  id: z.string(),
  shopId: z.string(),
  entityType: ApprovalEntityType,
  entityId: z.string(),
  status: ApprovalStatus,
  requestedByUserId: z.string(),
  approvedByUserId: z.string().nullable(),
  rejectedByUserId: z.string().nullable(),
  reason: z.string().nullable(),
  createdAt: z.date(),
  decidedAt: z.date().nullable(),
});
export type ApprovalRequest = z.infer<typeof ApprovalRequest>;
