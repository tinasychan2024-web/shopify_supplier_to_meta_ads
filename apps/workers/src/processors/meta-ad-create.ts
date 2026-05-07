import { Prisma } from "@prisma/client";
import {
  getAdJob,
  getAdTemplate,
  getProductMappingById,
  recordAdAttempt,
  recordAdResult,
  recordJobEvent,
  updateAdJobStatus,
} from "@ssa/db";
import { Jobs, prepareContent, type SupplierProduct } from "@ssa/domain";
import { withCorrelation } from "@ssa/observability";
import { type JobContext, type JobHandler } from "@ssa/queue";

import { type WorkerContext } from "../services/context.js";

interface AdJobPayload {
  adJobId: string;
  shopId: string;
  productMappingId: string;
  adTemplateId: string;
  creativeOverride: {
    title?: string;
    primaryText?: string;
    headline?: string;
    description?: string;
    imageUrl?: string;
    destinationUrl?: string;
    callToAction?: string;
  } | null;
}

export const createMetaAdCreateProcessor =
  (ctx: WorkerContext): JobHandler<AdJobPayload> =>
  async (payload, jobCtx: JobContext) => {
    const log = withCorrelation(ctx.logger, jobCtx.correlationId, {
      job: Jobs.MetaAdCreate,
      shopId: payload.shopId,
      adJobId: payload.adJobId,
    });

    const claimed = await ctx.idempotency.claim(jobCtx.idempotencyKey, 86_400);
    if (!claimed) {
      log.info("ad-create: idempotent skip");
      return;
    }

    const job = await getAdJob(ctx.db, payload.shopId, payload.adJobId);
    if (!job) {
      log.error("ad job not found");
      return;
    }

    await updateAdJobStatus(ctx.db, job.id, { status: "processing" });
    await recordJobEvent(ctx.db, {
      jobType: Jobs.MetaAdCreate,
      jobId: job.id,
      shopId: payload.shopId,
      eventName: "ad_job_processing",
    });

    const attemptNumber = job.retryCount + 1;

    try {
      const mapping = await getProductMappingById(ctx.db, payload.shopId, payload.productMappingId);
      if (!mapping) throw new Error("product_mapping_not_found");
      if (!ctx.registry.has(mapping.supplierCode)) {
        throw new Error(`supplier ${mapping.supplierCode} not registered`);
      }
      const supplier: SupplierProduct = await ctx.registry
        .get(mapping.supplierCode)
        .getProduct(mapping.supplierProductId);

      const template = await getAdTemplate(ctx.db, payload.shopId, payload.adTemplateId);
      if (!template) throw new Error("ad_template_not_found");
      if (template.defaultStatus !== "PAUSED") {
        throw new Error("template_must_be_paused_default");
      }

      const adAccountId = ctx.env.META_AD_ACCOUNT_ID ?? "DEV-AD-ACCOUNT";
      const pageId = ctx.env.META_PAGE_ID ?? "DEV-PAGE";

      const prepared = prepareContent({ product: supplier });
      if (!prepared.ok) {
        throw new Error(`content_prep_failed: ${prepared.error.code}`);
      }

      const creative = {
        title: payload.creativeOverride?.title ?? supplier.title,
        body: payload.creativeOverride?.primaryText ?? prepared.value.caption,
        imageUrl: payload.creativeOverride?.imageUrl ?? prepared.value.imageUrl,
        destinationUrl:
          payload.creativeOverride?.destinationUrl ??
          `https://${(await ctx.db.shop.findUnique({ where: { id: payload.shopId }, select: { shopDomain: true } }))?.shopDomain ?? "example.com"}/products/${supplier.supplierProductId}`,
        callToAction: payload.creativeOverride?.callToAction ?? "SHOP_NOW",
      };

      const adInput = {
        adAccountId,
        pageId,
        templateId: template.id,
        productMappingId: payload.productMappingId,
        campaign: {
          name: `${template.name} — ${supplier.title}`.slice(0, 200),
          objective: template.objective,
        },
        adSet: {
          name: `${template.name} — ${supplier.title} ad set`.slice(0, 200),
          dailyBudgetMinor: template.dailyBudgetMinor,
          targeting: template.targeting,
        },
        creative,
      };

      await recordAdAttempt(ctx.db, {
        adJobId: job.id,
        attemptNumber,
        status: "started",
        request: adInput as unknown as Prisma.InputJsonValue,
      });

      const outcome = await ctx.adsAdapter.createPausedAd(adInput);

      // Persist the result regardless of success/partial/failed — the
      // hierarchy IDs we *did* obtain must always be visible.
      await recordAdResult(ctx.db, {
        adJobId: job.id,
        shopId: payload.shopId,
        status:
          outcome.status === "paused"
            ? "paused"
            : outcome.status === "partial"
              ? "partial"
              : "failed",
        campaignId: outcome.hierarchy.campaignId,
        adSetId: outcome.hierarchy.adSetId,
        adCreativeId: outcome.hierarchy.adCreativeId,
        adId: outcome.hierarchy.adId,
        errorCode: outcome.status === "paused" ? null : outcome.errorCode,
        errorMessage: outcome.status === "paused" ? null : outcome.errorMessage,
        rawResponse: outcome.rawResponse as Prisma.InputJsonValue,
      });

      // Record JobEvents for each step that succeeded.
      if (outcome.hierarchy.campaignId) {
        await recordJobEvent(ctx.db, {
          jobType: Jobs.MetaAdCreate,
          jobId: job.id,
          shopId: payload.shopId,
          eventName: "campaign_created",
          eventPayload: { campaignId: outcome.hierarchy.campaignId } as Prisma.InputJsonValue,
        });
      }
      if (outcome.hierarchy.adSetId) {
        await recordJobEvent(ctx.db, {
          jobType: Jobs.MetaAdCreate,
          jobId: job.id,
          shopId: payload.shopId,
          eventName: "adset_created",
          eventPayload: { adSetId: outcome.hierarchy.adSetId } as Prisma.InputJsonValue,
        });
      }
      if (outcome.hierarchy.adCreativeId) {
        await recordJobEvent(ctx.db, {
          jobType: Jobs.MetaAdCreate,
          jobId: job.id,
          shopId: payload.shopId,
          eventName: "ad_creative_created",
          eventPayload: { adCreativeId: outcome.hierarchy.adCreativeId } as Prisma.InputJsonValue,
        });
      }
      if (outcome.hierarchy.adId) {
        await recordJobEvent(ctx.db, {
          jobType: Jobs.MetaAdCreate,
          jobId: job.id,
          shopId: payload.shopId,
          eventName: "ad_created",
          eventPayload: { adId: outcome.hierarchy.adId } as Prisma.InputJsonValue,
        });
      }

      if (outcome.status === "paused") {
        await recordAdAttempt(ctx.db, {
          adJobId: job.id,
          attemptNumber,
          status: "succeeded",
          request: adInput as unknown as Prisma.InputJsonValue,
          response: outcome.rawResponse as Prisma.InputJsonValue,
          finishedAt: new Date(),
        });
        await updateAdJobStatus(ctx.db, job.id, { status: "paused", errorMessage: null });
        await ctx.audit.write({
          shopId: payload.shopId,
          actor: { kind: "system", id: "workers/meta-ad-create", label: null },
          action: "ad_job.paused",
          entityType: "ad_job",
          entityId: job.id,
          details: { hierarchy: outcome.hierarchy, mode: outcome.mode },
        });
        log.info({ hierarchy: outcome.hierarchy, mode: outcome.mode }, "ad created (paused)");
        return;
      }

      if (outcome.status === "partial") {
        await recordAdAttempt(ctx.db, {
          adJobId: job.id,
          attemptNumber,
          status: "failed",
          request: adInput as unknown as Prisma.InputJsonValue,
          response: outcome.rawResponse as Prisma.InputJsonValue,
          errorCode: outcome.errorCode,
          errorMessage: outcome.errorMessage,
          finishedAt: new Date(),
        });
        await recordJobEvent(ctx.db, {
          jobType: Jobs.MetaAdCreate,
          jobId: job.id,
          shopId: payload.shopId,
          eventName: "partial_failure",
          eventPayload: {
            errorCode: outcome.errorCode,
            errorMessage: outcome.errorMessage,
            hierarchy: outcome.hierarchy,
          } as Prisma.InputJsonValue,
        });
        await updateAdJobStatus(ctx.db, job.id, {
          status: "failed",
          errorMessage: outcome.errorMessage,
          incrementRetry: true,
        });
        await ctx.audit.write({
          shopId: payload.shopId,
          actor: { kind: "system", id: "workers/meta-ad-create", label: null },
          action: "ad_job.partial_failure",
          entityType: "ad_job",
          entityId: job.id,
          details: { hierarchy: outcome.hierarchy, errorCode: outcome.errorCode },
        });
        log.error({ outcome }, "ad partial failure");
        throw new Error(`${outcome.errorCode}: ${outcome.errorMessage}`);
      }

      // failed (no hierarchy created)
      await recordAdAttempt(ctx.db, {
        adJobId: job.id,
        attemptNumber,
        status: "failed",
        request: adInput as unknown as Prisma.InputJsonValue,
        response: outcome.rawResponse as Prisma.InputJsonValue,
        errorCode: outcome.errorCode,
        errorMessage: outcome.errorMessage,
        finishedAt: new Date(),
      });
      throw new Error(`${outcome.errorCode}: ${outcome.errorMessage}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      log.error({ err }, "ad job failed");
      await updateAdJobStatus(ctx.db, job.id, {
        status: "failed",
        errorMessage: message,
        incrementRetry: true,
      });
      await recordJobEvent(ctx.db, {
        jobType: Jobs.MetaAdCreate,
        jobId: job.id,
        shopId: payload.shopId,
        eventName: "ad_job_failed",
        eventPayload: { errorMessage: message } as Prisma.InputJsonValue,
      });
      await ctx.audit.write({
        shopId: payload.shopId,
        actor: { kind: "system", id: "workers/meta-ad-create", label: null },
        action: "ad_job.failed",
        entityType: "ad_job",
        entityId: job.id,
        details: { errorMessage: message },
      });
      throw err;
    }
  };
