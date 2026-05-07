import { Prisma } from "@prisma/client";
import {
  openInventoryAlert,
  recordJobEvent,
  resolveInventoryAlertsFor,
} from "@ssa/db";
import {
  type InventorySnapshot,
  type InventorySyncPayload,
  Jobs,
} from "@ssa/domain";
import { withCorrelation } from "@ssa/observability";
import { type JobContext, type JobHandler } from "@ssa/queue";

import { type WorkerContext } from "../services/context.js";

const groupByProduct = (
  snapshots: InventorySnapshot[],
): Map<string, InventorySnapshot[]> => {
  const map = new Map<string, InventorySnapshot[]>();
  for (const s of snapshots) {
    const list = map.get(s.supplierProductId) ?? [];
    list.push(s);
    map.set(s.supplierProductId, list);
  }
  return map;
};

export const createInventorySyncProcessor =
  (ctx: WorkerContext): JobHandler<InventorySyncPayload> =>
  async (payload, jobCtx: JobContext) => {
    const log = withCorrelation(ctx.logger, jobCtx.correlationId, {
      job: Jobs.InventorySync,
      shopId: payload.shopId,
      supplierCode: payload.supplierCode,
    });

    if (!ctx.registry.has(payload.supplierCode)) {
      log.error({ supplierCode: payload.supplierCode }, "supplier not registered");
      return;
    }
    const connector = ctx.registry.get(payload.supplierCode);

    // If no specific products were given, use all known mappings for this shop.
    let productIds = payload.supplierProductIds ?? null;
    if (!productIds || productIds.length === 0) {
      const mappings = await ctx.db.productMapping.findMany({
        where: { shopId: payload.shopId, supplierCode: payload.supplierCode },
        select: { supplierProductId: true },
      });
      productIds = mappings.map((m) => m.supplierProductId);
    }
    if (productIds.length === 0) {
      log.info("no mapped products to sync");
      return;
    }

    const snapshots = await connector.syncInventory(productIds);
    log.info({ count: snapshots.length }, "fetched inventory snapshots");

    // Persist snapshots for history.
    if (snapshots.length > 0) {
      await ctx.db.supplierInventorySnapshot.createMany({
        data: snapshots.map((s) => ({
          supplierCode: s.supplierCode,
          supplierProductId: s.supplierProductId,
          supplierVariantId: s.supplierVariantId,
          inStock: s.inStock,
          baseCostMinor: s.baseCost?.amount ?? null,
          currency: s.baseCost?.currency ?? null,
          observedAt: s.observedAt,
        })),
      });
    }

    let opened = 0;
    let resolved = 0;
    for (const [productId, perVariant] of groupByProduct(snapshots)) {
      const allOut = perVariant.length > 0 && perVariant.every((s) => !s.inStock);
      if (allOut) {
        const out = await openInventoryAlert(ctx.db, {
          shopId: payload.shopId,
          supplierCode: payload.supplierCode,
          supplierProductId: productId,
          alertType: "out_of_stock",
          severity: "high",
          message: "All variants reported out of stock",
        });
        if (out.created) {
          opened += 1;
          await ctx.audit.write({
            shopId: payload.shopId,
            actor: { kind: "system", id: "workers/inventory-sync", label: null },
            action: "inventory.alert.opened",
            entityType: "supplier_product",
            entityId: `${payload.supplierCode}/${productId}`,
            details: { alertType: "out_of_stock", alertId: out.id },
          });
        }
      } else {
        const count = await resolveInventoryAlertsFor(ctx.db, {
          shopId: payload.shopId,
          supplierCode: payload.supplierCode,
          supplierProductId: productId,
          alertType: "out_of_stock",
        });
        if (count > 0) {
          resolved += count;
          await ctx.audit.write({
            shopId: payload.shopId,
            actor: { kind: "system", id: "workers/inventory-sync", label: null },
            action: "inventory.alert.resolved",
            entityType: "supplier_product",
            entityId: `${payload.supplierCode}/${productId}`,
            details: { alertType: "out_of_stock", count },
          });
        }
      }
    }

    await recordJobEvent(ctx.db, {
      jobType: Jobs.InventorySync,
      jobId: jobCtx.idempotencyKey,
      shopId: payload.shopId,
      eventName: "inventory.sync.completed",
      eventPayload: {
        snapshotCount: snapshots.length,
        productCount: productIds.length,
        alertsOpened: opened,
        alertsResolved: resolved,
      } as Prisma.InputJsonValue,
    });

    log.info({ opened, resolved }, "inventory sync done");
  };
