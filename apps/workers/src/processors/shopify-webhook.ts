import { type ShopifyWebhookProcessPayload } from "@ssa/domain";
import { type Logger, withCorrelation } from "@ssa/observability";
import { type JobContext, type JobHandler } from "@ssa/queue";

export const createShopifyWebhookProcessor =
  (logger: Logger): JobHandler<ShopifyWebhookProcessPayload> =>
  async (payload, ctx: JobContext) => {
    const log = withCorrelation(logger, ctx.correlationId, {
      job: "shopify.webhook.process",
      topic: payload.topic,
      shopDomain: payload.shopDomain,
    });
    log.info("webhook received");
    log.warn("Phase 2 stub: webhook handling not implemented");
  };
