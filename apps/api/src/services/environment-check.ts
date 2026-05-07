import { type Env } from "@ssa/config";
import { recordEnvironmentCheck, type DbClient } from "@ssa/db";

export interface EnvCheckEval {
  provider: "shopify" | "meta" | "supplier" | "database" | "queue";
  status: "healthy" | "warning" | "error";
  summary: string;
  details: Record<string, unknown>;
}

export const evaluateEnvironment = async (
  db: DbClient,
  env: Env,
): Promise<EnvCheckEval[]> => {
  const out: EnvCheckEval[] = [];

  // Database — actually ping it.
  try {
    await db.$queryRaw`SELECT 1`;
    out.push({
      provider: "database",
      status: "healthy",
      summary: "postgres reachable",
      details: { url: env.DATABASE_URL.replace(/\/\/[^@]+@/, "//***@") },
    });
  } catch (err) {
    out.push({
      provider: "database",
      status: "error",
      summary: "postgres unreachable",
      details: { error: String(err) },
    });
  }

  // Queue (Redis) — we don't ping here; just check the URL is configured.
  if (!env.REDIS_URL) {
    out.push({
      provider: "queue",
      status: "error",
      summary: "REDIS_URL missing",
      details: {},
    });
  } else {
    out.push({
      provider: "queue",
      status: "healthy",
      summary: "redis url configured",
      details: { redisUrl: env.REDIS_URL.replace(/\/\/[^@]+@/, "//***@") },
    });
  }

  // Shopify
  const shopifyMissing = [
    !env.SHOPIFY_API_KEY && "SHOPIFY_API_KEY",
    !env.SHOPIFY_API_SECRET && "SHOPIFY_API_SECRET",
    !env.SHOPIFY_WEBHOOK_SECRET && "SHOPIFY_WEBHOOK_SECRET",
  ].filter((x): x is string => Boolean(x));
  out.push({
    provider: "shopify",
    status: shopifyMissing.length === 0 ? "healthy" : "warning",
    summary:
      shopifyMissing.length === 0
        ? "OAuth + webhook config present"
        : `missing ${shopifyMissing.join(", ")}`,
    details: { missing: shopifyMissing, apiVersion: env.SHOPIFY_API_VERSION },
  });

  // Meta — split the publishing capability and the ads capability.
  const metaCoreMissing = [
    !env.META_APP_ID && "META_APP_ID",
    !env.META_APP_SECRET && "META_APP_SECRET",
  ].filter((x): x is string => Boolean(x));
  const publishCapable =
    Boolean(env.META_PAGE_ID && env.META_PAGE_ACCESS_TOKEN) ||
    Boolean(env.META_IG_USER_ID && env.META_USER_ACCESS_TOKEN);
  const adsCapable = Boolean(env.META_AD_ACCOUNT_ID && env.META_ADS_ACCESS_TOKEN);
  let metaStatus: EnvCheckEval["status"] = "healthy";
  if (metaCoreMissing.length > 0) {
    metaStatus = "error";
  } else if (!publishCapable && !adsCapable) {
    metaStatus = "warning";
  } else if (!publishCapable || !adsCapable) {
    metaStatus = "warning";
  }
  out.push({
    provider: "meta",
    status: metaStatus,
    summary:
      metaCoreMissing.length > 0
        ? `missing ${metaCoreMissing.join(", ")}`
        : `publish=${publishCapable ? "ok" : "off"}, ads=${adsCapable ? "ok" : "off"}`,
    details: { missing: metaCoreMissing, publishCapable, adsCapable },
  });

  // Suppliers
  const supplierFlags = {
    mock: env.SUPPLIER_MOCK_ENABLED,
    cj: env.SUPPLIER_CJ_ENABLED,
    spocket: env.SUPPLIER_SPOCKET_ENABLED,
    autods: env.SUPPLIER_AUTODS_ENABLED,
    zendrop: env.SUPPLIER_ZENDROP_ENABLED,
  };
  const enabled = Object.entries(supplierFlags)
    .filter(([, on]) => on)
    .map(([code]) => code);
  out.push({
    provider: "supplier",
    status: enabled.length === 0 ? "warning" : "healthy",
    summary: enabled.length === 0 ? "no suppliers enabled" : `${enabled.length} enabled`,
    details: { enabled },
  });

  return out;
};

export const runEnvironmentCheck = async (
  db: DbClient,
  env: Env,
  shopId: string,
): Promise<EnvCheckEval[]> => {
  const evals = await evaluateEnvironment(db, env);
  for (const e of evals) {
    await recordEnvironmentCheck(db, {
      shopId,
      environment: env.NODE_ENV === "production" ? "production" : "local",
      provider: e.provider,
      status: e.status,
      summary: e.summary,
      details: e.details,
    });
  }
  return evals;
};
