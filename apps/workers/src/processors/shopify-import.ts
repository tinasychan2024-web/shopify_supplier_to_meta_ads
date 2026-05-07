import { Prisma } from "@prisma/client";
import {
  getImportJob,
  getPricingRule,
  persistShopifyProduct,
  recordJobEvent,
  updateImportJobStatus,
  upsertProductMapping,
} from "@ssa/db";
import {
  type CurrencyCode,
  Jobs,
  type ShopifyProductImportPayload,
} from "@ssa/domain";
import { withCorrelation } from "@ssa/observability";
import { type JobContext, type JobHandler } from "@ssa/queue";
import { importSupplierProduct } from "@ssa/shopify";

import { type WorkerContext } from "../services/context.js";

interface EnrichedPayload extends ShopifyProductImportPayload {
  importJobId: string;
}

const isEnriched = (
  payload: ShopifyProductImportPayload,
): payload is EnrichedPayload =>
  typeof (payload as { importJobId?: unknown }).importJobId === "string";

export const createShopifyImportProcessor =
  (ctx: WorkerContext): JobHandler<ShopifyProductImportPayload> =>
  async (payload, jobCtx: JobContext) => {
    const log = withCorrelation(ctx.logger, jobCtx.correlationId, {
      job: Jobs.ShopifyProductImport,
      shopId: payload.shopId,
      supplierProductId: payload.supplierProductId,
    });

    if (!isEnriched(payload)) {
      log.error("payload missing importJobId; cannot reconcile job state");
      return;
    }

    const claimed = await ctx.idempotency.claim(jobCtx.idempotencyKey, 86_400);
    if (!claimed) {
      log.info("idempotency key already claimed; skipping");
      return;
    }

    const job = await getImportJob(ctx.db, payload.shopId, payload.importJobId);
    if (!job) {
      log.error("import job not found");
      return;
    }

    await updateImportJobStatus(ctx.db, job.id, { status: "processing" });
    await recordJobEvent(ctx.db, {
      jobType: Jobs.ShopifyProductImport,
      jobId: job.id,
      shopId: payload.shopId,
      eventName: "import.processing",
    });

    try {
      if (!ctx.registry.has(payload.supplierCode)) {
        throw new Error(`supplier ${payload.supplierCode} not registered`);
      }
      const connector = ctx.registry.get(payload.supplierCode);
      const supplierProduct = await connector.getProduct(payload.supplierProductId);

      const rule = await getPricingRule(ctx.db, payload.shopId, payload.pricingRuleId);
      if (!rule) {
        throw new Error(`pricing rule ${payload.pricingRuleId} not found`);
      }

      const result = await importSupplierProduct(ctx.shopifyAdapter, {
        shopId: payload.shopId,
        product: supplierProduct,
        pricingRule: {
          ...rule,
          floorMinor: rule.floorMinor ?? null,
        },
        status: payload.initialStatus,
      });

      const persisted = await persistShopifyProduct(ctx.db, {
        shopId: payload.shopId,
        shopifyProductGid: result.shopifyProductGid,
        title: supplierProduct.title,
        status: payload.initialStatus,
        variants: result.pricedVariants.map((pv, idx) => ({
          shopifyVariantGid: result.variantGids[idx] ?? "",
          sku: supplierProduct.variants[idx]?.sku ?? null,
          priceMinor: pv.price.amount,
          currency: pv.price.currency as CurrencyCode,
        })),
      });

      const mapping = await upsertProductMapping(ctx.db, {
        shopId: payload.shopId,
        supplierCode: payload.supplierCode,
        supplierProductId: payload.supplierProductId,
        shopifyProductDbId: persisted.id,
      });

      await updateImportJobStatus(ctx.db, job.id, {
        status: "completed",
        productMappingId: mapping.id,
        shopifyProductId: persisted.id,
        errorMessage: null,
      });

      await recordJobEvent(ctx.db, {
        jobType: Jobs.ShopifyProductImport,
        jobId: job.id,
        shopId: payload.shopId,
        eventName: "import.completed",
        eventPayload: {
          adapterMode: result.adapterMode,
          shopifyProductGid: result.shopifyProductGid,
          variantCount: result.variantGids.length,
        } as Prisma.InputJsonValue,
      });

      await ctx.audit.write({
        shopId: payload.shopId,
        actor: { kind: "system", id: "workers/shopify-import", label: null },
        action: "import.completed",
        entityType: "product_mapping",
        entityId: mapping.id,
        details: {
          adapterMode: result.adapterMode,
          shopifyProductGid: result.shopifyProductGid,
        },
      });

      log.info({ shopifyProductGid: result.shopifyProductGid }, "import completed");
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      log.error({ err }, "import failed");
      await updateImportJobStatus(ctx.db, job.id, {
        status: "failed",
        errorMessage: message,
        incrementRetry: true,
      });
      await recordJobEvent(ctx.db, {
        jobType: Jobs.ShopifyProductImport,
        jobId: job.id,
        shopId: payload.shopId,
        eventName: "import.failed",
        eventPayload: { errorMessage: message } as Prisma.InputJsonValue,
      });
      await ctx.audit.write({
        shopId: payload.shopId,
        actor: { kind: "system", id: "workers/shopify-import", label: null },
        action: "import.failed",
        entityType: "supplier_product",
        entityId: `${payload.supplierCode}/${payload.supplierProductId}`,
        details: { errorMessage: message },
      });
      throw err;
    }
  };
