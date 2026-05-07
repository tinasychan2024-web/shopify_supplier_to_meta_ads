import { type Env, SupplierEnv } from "@ssa/config";
import { recordHealthSnapshot, type DbClient } from "@ssa/db";

export interface HealthEval {
  provider: "shopify" | "meta" | "supplier";
  status: "healthy" | "warning" | "error";
  summary: string;
  details: Record<string, unknown>;
}

export const evaluateShopifyHealth = (env: Env): HealthEval => {
  const missing: string[] = [];
  if (!env.SHOPIFY_API_KEY) missing.push("SHOPIFY_API_KEY");
  if (!env.SHOPIFY_API_SECRET) missing.push("SHOPIFY_API_SECRET");
  if (!env.SHOPIFY_WEBHOOK_SECRET) missing.push("SHOPIFY_WEBHOOK_SECRET");
  if (missing.length === 0) {
    return {
      provider: "shopify",
      status: "healthy",
      summary: "OAuth + webhook config present",
      details: { apiVersion: env.SHOPIFY_API_VERSION },
    };
  }
  return {
    provider: "shopify",
    status: "warning",
    summary: `missing config: ${missing.join(", ")}`,
    details: { missing },
  };
};

export const evaluateMetaHealth = (env: Env): HealthEval => {
  const missing: string[] = [];
  if (!env.META_APP_ID) missing.push("META_APP_ID");
  if (!env.META_APP_SECRET) missing.push("META_APP_SECRET");
  const publishCapable =
    Boolean(env.META_PAGE_ID && env.META_PAGE_ACCESS_TOKEN) ||
    Boolean(env.META_IG_USER_ID && env.META_USER_ACCESS_TOKEN);
  if (missing.length > 0) {
    return {
      provider: "meta",
      status: "error",
      summary: `missing config: ${missing.join(", ")}`,
      details: { missing, publishCapable: false },
    };
  }
  if (!publishCapable) {
    return {
      provider: "meta",
      status: "warning",
      summary: "OAuth config present, but no Page or IG user configured for publishing",
      details: {
        hasPage: Boolean(env.META_PAGE_ID),
        hasPageToken: Boolean(env.META_PAGE_ACCESS_TOKEN),
        hasIG: Boolean(env.META_IG_USER_ID),
      },
    };
  }
  return {
    provider: "meta",
    status: "healthy",
    summary: "publishing-capable",
    details: { graphApiVersion: env.META_GRAPH_API_VERSION },
  };
};

export const evaluateSupplierHealth = (env: Env): HealthEval => {
  const cfg = SupplierEnv(env);
  const enabled = Object.entries(cfg)
    .filter(([code, c]) => code !== "_supplierCfg" && (c as { enabled?: boolean }).enabled)
    .map(([code]) => code);
  if (enabled.length === 0) {
    return {
      provider: "supplier",
      status: "warning",
      summary: "no suppliers enabled",
      details: { enabled: [] },
    };
  }
  return {
    provider: "supplier",
    status: "healthy",
    summary: `${enabled.length} supplier(s) enabled`,
    details: { enabled },
  };
};

export const runConnectionHealth = async (
  db: DbClient,
  env: Env,
  shopId: string,
): Promise<HealthEval[]> => {
  const evals = [
    evaluateShopifyHealth(env),
    evaluateMetaHealth(env),
    evaluateSupplierHealth(env),
  ];
  for (const e of evals) {
    await recordHealthSnapshot(db, {
      shopId,
      provider: e.provider,
      status: e.status,
      summary: e.summary,
      details: e.details,
    });
  }
  return evals;
};
