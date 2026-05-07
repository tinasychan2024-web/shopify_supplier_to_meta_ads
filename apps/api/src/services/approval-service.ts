import { Prisma } from "@prisma/client";
import {
  decideApproval,
  getAdJob,
  getApprovalRequest,
  recordJobEvent,
  updateAdJobStatus,
  type DbClient,
} from "@ssa/db";
import { Jobs } from "@ssa/domain";
import { type AuditLogWriter } from "@ssa/observability";
import { type JobQueue } from "@ssa/queue";

export interface ApprovalServiceDeps {
  db: DbClient;
  queue: JobQueue;
  audit: AuditLogWriter;
}

export interface DecideInput {
  shopId: string;
  approvalId: string;
  decision: "approved" | "rejected";
  userId: string;
  reason?: string | null;
}

export interface DecideResult {
  approvalId: string;
  decision: "approved" | "rejected";
  // Set when an ad-create job was enqueued as a side-effect of approval.
  enqueuedQueueJobId?: string;
}

export const decide = async (
  deps: ApprovalServiceDeps,
  input: DecideInput,
): Promise<DecideResult> => {
  const approval = await getApprovalRequest(deps.db, input.shopId, input.approvalId);
  if (!approval) {
    throw Object.assign(new Error("approval_not_found"), { statusCode: 404 });
  }
  if (approval.status !== "pending") {
    throw Object.assign(new Error("approval_already_decided"), { statusCode: 409 });
  }

  const transitioned = await decideApproval(deps.db, input.shopId, input.approvalId, {
    kind: input.decision,
    userId: input.userId,
    reason: input.reason ?? null,
  });
  if (!transitioned.updated) {
    // Race: someone else decided it.
    throw Object.assign(new Error("approval_already_decided"), { statusCode: 409 });
  }

  await deps.audit.write({
    shopId: input.shopId,
    actor: { kind: "user", id: input.userId, label: null },
    action: input.decision === "approved" ? "approval.granted" : "approval.rejected",
    entityType: "approval_request",
    entityId: input.approvalId,
    details: { entityType: approval.entityType, entityId: approval.entityId },
  });

  // For ad_job approvals, on approve we enqueue meta.ad.create. On reject the
  // ad job stays in `queued` (operator can re-request approval later).
  if (approval.entityType !== "ad_job") {
    return { approvalId: input.approvalId, decision: input.decision };
  }

  const job = await getAdJob(deps.db, input.shopId, approval.entityId);
  if (!job) {
    return { approvalId: input.approvalId, decision: input.decision };
  }

  const eventName = input.decision === "approved" ? "approval_granted" : "approval_rejected";
  await recordJobEvent(deps.db, {
    jobType: Jobs.MetaAdCreate,
    jobId: job.id,
    shopId: input.shopId,
    eventName,
    eventPayload: { approvalId: input.approvalId } as Prisma.InputJsonValue,
  });

  if (input.decision !== "approved") {
    return { approvalId: input.approvalId, decision: input.decision };
  }

  // Enqueue meta.ad.create.
  const payload = job.payload as Record<string, unknown>;
  const enrichedPayload = { ...payload, adJobId: job.id };
  const queueJobId = await deps.queue.enqueue(Jobs.MetaAdCreate, enrichedPayload, {
    jobId: `ad-create:${job.id}`,
  });
  await updateAdJobStatus(deps.db, job.id, { status: "queued" });

  return {
    approvalId: input.approvalId,
    decision: input.decision,
    enqueuedQueueJobId: queueJobId,
  };
};
