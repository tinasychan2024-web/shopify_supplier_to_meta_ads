import { type JobContext, type JobHandler } from "@ssa/queue";

import { type WorkerContext } from "../services/context.js";
import { runPublish, type PublishJobPayload } from "../services/publish-runner.js";

export const createInstagramPublishProcessor =
  (ctx: WorkerContext): JobHandler<PublishJobPayload> =>
  async (payload, jobCtx: JobContext) => {
    const claimed = await ctx.idempotency.claim(jobCtx.idempotencyKey, 86_400);
    if (!claimed) {
      ctx.logger.info({ correlationId: jobCtx.correlationId }, "ig publish: idempotent skip");
      return;
    }
    await runPublish(
      {
        db: ctx.db,
        logger: ctx.logger,
        audit: ctx.audit,
        registry: ctx.registry,
        facebookPublisher: ctx.facebookPublisher,
        instagramPublisher: ctx.instagramPublisher,
        pollIntervalMs: ctx.env.IG_PUBLISH_POLL_INTERVAL_MS,
        maxWaitMs: ctx.env.IG_PUBLISH_MAX_WAIT_MS,
        pageId: ctx.env.META_PAGE_ID,
        pageAccessToken: ctx.env.META_PAGE_ACCESS_TOKEN,
        igUserId: ctx.env.META_IG_USER_ID,
        userAccessToken: ctx.env.META_USER_ACCESS_TOKEN,
      },
      payload,
      jobCtx,
    );
  };
