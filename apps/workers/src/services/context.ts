import { type Env } from "@ssa/config";
import { type ConnectorRegistry } from "@ssa/connectors-core";
import { type DbClient } from "@ssa/db";
import { type MetaAdsAdapter } from "@ssa/meta-ads";
import { type FacebookPublisher } from "@ssa/meta-publish-facebook";
import { type InstagramPublisher } from "@ssa/meta-publish-instagram";
import { type AuditLogWriter, type Logger } from "@ssa/observability";
import { type IdempotencyStore } from "@ssa/queue";
import { type ShopifyImportAdapter } from "@ssa/shopify";

export interface WorkerContext {
  env: Env;
  logger: Logger;
  db: DbClient;
  registry: ConnectorRegistry;
  audit: AuditLogWriter;
  idempotency: IdempotencyStore;
  shopifyAdapter: ShopifyImportAdapter;
  facebookPublisher: FacebookPublisher;
  instagramPublisher: InstagramPublisher;
  adsAdapter: MetaAdsAdapter;
}
