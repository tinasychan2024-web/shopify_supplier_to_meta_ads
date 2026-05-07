import { loadEnv } from "@ssa/config";
import { createDbAuditWriter, getDbClient } from "@ssa/db";
import { Jobs } from "@ssa/domain";
import { buildMetaAdsAdapter } from "@ssa/meta-ads";
import { MetaGraphClient } from "@ssa/meta-graph";
import { buildFacebookPublisher } from "@ssa/meta-publish-facebook";
import { buildInstagramPublisher } from "@ssa/meta-publish-instagram";
import { createLogger } from "@ssa/observability";
import { createBullMQAdapter } from "@ssa/queue";
import { MockShopifyImportAdapter } from "@ssa/shopify";

import { createShopifyImportProcessor } from "./processors/shopify-import.js";
import { createShopifyWebhookProcessor } from "./processors/shopify-webhook.js";
import { createFacebookPublishProcessor } from "./processors/meta-publish-facebook.js";
import { createInstagramPublishProcessor } from "./processors/meta-publish-instagram.js";
import { createMetaAdCreateProcessor } from "./processors/meta-ad-create.js";
import { createInventorySyncProcessor } from "./processors/inventory-sync.js";
import { createTrackingSyncProcessor } from "./processors/tracking-sync.js";
import { createDeadLetterReplayProcessor } from "./processors/dead-letter-replay.js";
import { buildConnectorRegistry } from "./services/connector-registry.js";

const main = async (): Promise<void> => {
  const env = loadEnv();
  const logger = createLogger({
    name: "ssa-workers",
    level: env.LOG_LEVEL,
    pretty: env.PINO_PRETTY,
  });

  const queue = createBullMQAdapter({
    redisUrl: env.REDIS_URL,
    queuePrefix: env.QUEUE_PREFIX,
    defaultAttempts: env.QUEUE_DEFAULT_ATTEMPTS,
    defaultBackoffMs: env.QUEUE_DEFAULT_BACKOFF_MS,
  });

  const db = getDbClient(env.DATABASE_URL);
  const audit = createDbAuditWriter(db);
  const registry = buildConnectorRegistry(env);
  const shopifyAdapter = new MockShopifyImportAdapter();

  // Build Meta publishers. If no token is configured, fall back to dev-mode
  // publishers that synthesise external IDs so the UI flow remains usable
  // without app-review-gated credentials.
  const fbToken = env.META_PAGE_ACCESS_TOKEN;
  const igToken = env.META_USER_ACCESS_TOKEN;
  const fbClient = fbToken
    ? new MetaGraphClient({ apiVersion: env.META_GRAPH_API_VERSION, accessToken: fbToken })
    : null;
  const igClient = igToken
    ? new MetaGraphClient({ apiVersion: env.META_GRAPH_API_VERSION, accessToken: igToken })
    : null;
  const facebookPublisher = buildFacebookPublisher(fbClient);
  const instagramPublisher = buildInstagramPublisher(igClient);

  // Phase 5: Marketing API ads adapter. Mirrors the publishers — falls back to
  // dev-mode synthetic IDs when no `META_ADS_ACCESS_TOKEN` is configured.
  const adsToken = env.META_ADS_ACCESS_TOKEN;
  const adsClient = adsToken
    ? new MetaGraphClient({ apiVersion: env.META_GRAPH_API_VERSION, accessToken: adsToken })
    : null;
  const adsAdapter = buildMetaAdsAdapter(adsClient, adsToken ?? null);

  const ctx = {
    env,
    logger,
    db,
    registry,
    audit,
    idempotency: queue,
    shopifyAdapter,
    facebookPublisher,
    instagramPublisher,
    adsAdapter,
  };

  await queue.consume(Jobs.ShopifyProductImport, createShopifyImportProcessor(ctx));
  await queue.consume(Jobs.ShopifyWebhookProcess, createShopifyWebhookProcessor(logger));
  await queue.consume(Jobs.MetaPublishFacebook, createFacebookPublishProcessor(ctx));
  await queue.consume(Jobs.MetaPublishInstagram, createInstagramPublishProcessor(ctx));
  await queue.consume(Jobs.MetaAdCreate, createMetaAdCreateProcessor(ctx));
  await queue.consume(Jobs.InventorySync, createInventorySyncProcessor(ctx));
  await queue.consume(Jobs.TrackingSync, createTrackingSyncProcessor(logger));
  await queue.consume(Jobs.DeadLetterReplay, createDeadLetterReplayProcessor(logger));

  logger.info(
    {
      suppliers: registry.list().map((c) => c.supplierCode),
      fbMode: facebookPublisher.mode,
      igMode: instagramPublisher.mode,
      adsMode: adsAdapter.mode,
    },
    "workers ready",
  );

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, "workers shutting down");
    try {
      await queue.close();
      await db.$disconnect();
    } finally {
      process.exit(0);
    }
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
};

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("fatal:", err);
  process.exit(1);
});
