import { Jobs } from "@ssa/domain";
import { newCorrelationId } from "@ssa/observability";
import { verifyShopifyWebhook } from "@ssa/shopify";
import { type FastifyInstance, type FastifyRequest } from "fastify";

import { type ServerDeps } from "../server.js";

interface ShopifyWebhookHeaders {
  "x-shopify-hmac-sha256"?: string;
  "x-shopify-topic"?: string;
  "x-shopify-shop-domain"?: string;
}

const handleShopifyWebhook = async (
  app: FastifyInstance,
  deps: ServerDeps,
  req: FastifyRequest,
): Promise<{ status: "queued" } | { status: "rejected"; reason: string }> => {
  const secret = deps.env.SHOPIFY_WEBHOOK_SECRET;
  if (!secret) {
    req.log.error("SHOPIFY_WEBHOOK_SECRET missing; cannot verify webhooks");
    return { status: "rejected", reason: "webhook_secret_missing" };
  }
  const headers = req.headers as ShopifyWebhookHeaders;
  const rawBody = (req as unknown as { rawBody?: Buffer }).rawBody;
  if (!rawBody || !headers["x-shopify-hmac-sha256"] || !headers["x-shopify-topic"] || !headers["x-shopify-shop-domain"]) {
    return { status: "rejected", reason: "missing_headers_or_body" };
  }
  const ok = verifyShopifyWebhook({
    rawBody,
    hmacHeader: headers["x-shopify-hmac-sha256"],
    secret,
  });
  if (!ok) {
    return { status: "rejected", reason: "invalid_hmac" };
  }

  await deps.queue.enqueue(Jobs.ShopifyWebhookProcess, {
    correlationId: newCorrelationId(),
    shopId: headers["x-shopify-shop-domain"],
    idempotencyKey: `${headers["x-shopify-topic"]}:${headers["x-shopify-shop-domain"]}:${rawBody.length}`,
    attempt: 0,
    topic: headers["x-shopify-topic"],
    shopDomain: headers["x-shopify-shop-domain"],
    payload: req.body,
  });

  void app;
  return { status: "queued" };
};

export const registerShopifyWebhookRoutes = async (
  app: FastifyInstance,
  deps: ServerDeps,
): Promise<void> => {
  const handler = async (req: FastifyRequest, reply: import("fastify").FastifyReply) => {
    const result = await handleShopifyWebhook(app, deps, req);
    if (result.status === "queued") {
      return reply.code(202).send({ status: "queued" });
    }
    return reply.code(401).send({ error: "rejected", reason: result.reason });
  };

  app.post("/webhooks/shopify/products", handler);
  app.post("/webhooks/shopify/orders", handler);
  app.post("/webhooks/shopify/app/uninstalled", handler);
};
