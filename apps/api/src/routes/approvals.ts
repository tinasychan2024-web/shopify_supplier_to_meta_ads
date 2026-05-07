import { listApprovalRequests } from "@ssa/db";
import { ApprovalDecisionInput } from "@ssa/domain";
import { type FastifyInstance } from "fastify";
import { z } from "zod";

import { type ServerDeps } from "../server.js";
import { decide } from "../services/approval-service.js";
import { requireShopSession } from "../session.js";

const StatusQuery = z.object({
  status: z.enum(["pending", "approved", "rejected"]).optional(),
});

const IdParams = z.object({ id: z.string().min(1) });

export const registerApprovalRoutes = async (
  app: FastifyInstance,
  deps: ServerDeps,
): Promise<void> => {
  app.get("/api/approvals", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) return;
    const parsed = StatusQuery.safeParse(req.query);
    const items = await listApprovalRequests(
      deps.db,
      session.shopId,
      parsed.success ? parsed.data.status : undefined,
    );
    return reply.send({ items });
  });

  const submit =
    (kind: "approved" | "rejected") =>
    async (req: import("fastify").FastifyRequest, reply: import("fastify").FastifyReply) => {
      const session = await requireShopSession(deps.db, req, reply);
      if (!session) return;
      const ids = IdParams.safeParse(req.params);
      if (!ids.success) return reply.code(400).send({ error: "invalid_request" });
      const parsed = ApprovalDecisionInput.safeParse(req.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send({ error: "invalid_request", details: parsed.error.issues });
      }
      try {
        const result = await decide(
          { db: deps.db, queue: deps.queue, audit: deps.audit },
          {
            shopId: session.shopId,
            approvalId: ids.data.id,
            decision: kind,
            userId:
              (req.headers["x-ssa-user-id"] as string | undefined) ?? "dev-operator",
            reason: parsed.data.reason ?? null,
          },
        );
        return reply.send(result);
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode ?? 500;
        return reply.code(status).send({ error: (err as Error).message });
      }
    };

  app.post("/api/approvals/:id/approve", submit("approved"));
  app.post("/api/approvals/:id/reject", submit("rejected"));
};
