-- CreateEnum
CREATE TYPE "SupplierCode" AS ENUM ('mock', 'cj', 'spocket', 'autods', 'zendrop', 'aliexpress');

-- CreateEnum
CREATE TYPE "SupplierConnectionStatus" AS ENUM ('pending', 'connected', 'invalid_credentials', 'disabled');

-- CreateEnum
CREATE TYPE "CurrencyCode" AS ENUM ('USD', 'EUR', 'GBP', 'CAD', 'AUD');

-- CreateEnum
CREATE TYPE "OAuthProvider" AS ENUM ('shopify', 'meta');

-- CreateEnum
CREATE TYPE "ShopifyProductStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProductMappingStatus" AS ENUM ('imported', 'pending_import', 'out_of_sync', 'supplier_unavailable', 'removed');

-- CreateEnum
CREATE TYPE "ImportJobStatus" AS ENUM ('queued', 'processing', 'completed', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "PricingRoundingMode" AS ENUM ('none', 'psychological_99');

-- CreateEnum
CREATE TYPE "PublishChannel" AS ENUM ('facebook', 'instagram');

-- CreateEnum
CREATE TYPE "PublishStatus" AS ENUM ('queued', 'processing', 'published', 'failed', 'timeout');

-- CreateEnum
CREATE TYPE "PublishAttemptStatus" AS ENUM ('started', 'processing', 'succeeded', 'failed', 'timeout');

-- CreateEnum
CREATE TYPE "AdJobStatus" AS ENUM ('queued', 'processing', 'paused', 'created', 'failed', 'timeout');

-- CreateEnum
CREATE TYPE "AdAttemptStatus" AS ENUM ('started', 'processing', 'succeeded', 'failed', 'timeout');

-- CreateEnum
CREATE TYPE "AdResultStatus" AS ENUM ('paused', 'created', 'failed', 'partial');

-- CreateEnum
CREATE TYPE "InventoryAlertType" AS ENUM ('out_of_stock', 'price_changed', 'shipping_risk', 'unavailable');

-- CreateEnum
CREATE TYPE "InventoryAlertSeverity" AS ENUM ('low', 'medium', 'high');

-- CreateEnum
CREATE TYPE "ApprovalEntityType" AS ENUM ('ad_job', 'ad_template', 'publish_job');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('pending', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "AuditEntityType" AS ENUM ('shop', 'supplier_connection', 'supplier_product', 'product_mapping', 'pricing_rule', 'publish_job', 'ad_template', 'ad_job', 'approval_request', 'environment_check');

-- CreateEnum
CREATE TYPE "AuditActorKind" AS ENUM ('user', 'system');

-- CreateEnum
CREATE TYPE "EnvironmentName" AS ENUM ('local', 'staging', 'production');

-- CreateEnum
CREATE TYPE "HealthStatus" AS ENUM ('healthy', 'warning', 'error');

-- CreateEnum
CREATE TYPE "HealthProvider" AS ENUM ('shopify', 'meta', 'supplier', 'database', 'queue');

-- CreateEnum
CREATE TYPE "DeadLetterStatus" AS ENUM ('open', 'replayed', 'dismissed');

-- CreateTable
CREATE TABLE "merchants" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "merchants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shops" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "shopDomain" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL DEFAULT 'US',
    "installedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "uninstalledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "oauth_tokens" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "provider" "OAuthProvider" NOT NULL,
    "accessTokenCipher" TEXT NOT NULL,
    "refreshTokenCipher" TEXT,
    "scope" TEXT[],
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "oauth_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_connections" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "supplierCode" "SupplierCode" NOT NULL,
    "status" "SupplierConnectionStatus" NOT NULL DEFAULT 'pending',
    "credentialsCipher" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_product_cache" (
    "id" TEXT NOT NULL,
    "supplierCode" "SupplierCode" NOT NULL,
    "supplierProductId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "brand" TEXT,
    "category" TEXT,
    "tags" TEXT[],
    "baseCostMinor" BIGINT NOT NULL,
    "currency" "CurrencyCode" NOT NULL DEFAULT 'USD',
    "shipsToCountries" TEXT[],
    "estimatedShipDaysUS" INTEGER,
    "rawPayload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_product_cache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_product_media" (
    "id" TEXT NOT NULL,
    "supplierProductCacheId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "supplier_product_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_inventory_snapshots" (
    "id" TEXT NOT NULL,
    "supplierCode" "SupplierCode" NOT NULL,
    "supplierProductId" TEXT NOT NULL,
    "supplierVariantId" TEXT,
    "inStock" BOOLEAN NOT NULL,
    "baseCostMinor" BIGINT,
    "currency" "CurrencyCode",
    "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supplier_inventory_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_scores" (
    "id" TEXT NOT NULL,
    "supplierCode" "SupplierCode" NOT NULL,
    "supplierProductId" TEXT NOT NULL,
    "shipsToUS" BOOLEAN NOT NULL,
    "shipDaysUS" INTEGER,
    "marginPercent" DOUBLE PRECISION,
    "mediaCount" INTEGER NOT NULL,
    "hasVideo" BOOLEAN NOT NULL,
    "reliabilityScore" DOUBLE PRECISION NOT NULL,
    "totalScore" DOUBLE PRECISION NOT NULL,
    "evaluatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shopify_products" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "shopifyProductGid" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" "ShopifyProductStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shopify_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shopify_variants" (
    "id" TEXT NOT NULL,
    "shopifyProductId" TEXT NOT NULL,
    "shopifyVariantGid" TEXT NOT NULL,
    "sku" TEXT,
    "priceMinor" BIGINT NOT NULL,
    "currency" "CurrencyCode" NOT NULL DEFAULT 'USD',
    "inventoryQuantity" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shopify_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_mappings" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "supplierCode" "SupplierCode" NOT NULL,
    "supplierProductId" TEXT NOT NULL,
    "shopifyProductId" TEXT NOT NULL,
    "status" "ProductMappingStatus" NOT NULL DEFAULT 'pending_import',
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_jobs" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "supplierCode" "SupplierCode" NOT NULL,
    "supplierProductId" TEXT NOT NULL,
    "pricingRuleId" TEXT NOT NULL,
    "initialStatus" "ShopifyProductStatus" NOT NULL DEFAULT 'DRAFT',
    "status" "ImportJobStatus" NOT NULL DEFAULT 'queued',
    "payload" JSONB NOT NULL,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "maxRetries" INTEGER NOT NULL DEFAULT 3,
    "errorMessage" TEXT,
    "productMappingId" TEXT,
    "shopifyProductId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "import_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pricing_rules" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "markupMultiplier" DOUBLE PRECISION NOT NULL,
    "floorMinor" BIGINT,
    "currency" "CurrencyCode" NOT NULL DEFAULT 'USD',
    "rounding" "PricingRoundingMode" NOT NULL DEFAULT 'none',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pricing_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "publish_targets" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "channel" "PublishChannel" NOT NULL,
    "pageId" TEXT,
    "igUserId" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "publish_targets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "publish_jobs" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "channel" "PublishChannel" NOT NULL,
    "status" "PublishStatus" NOT NULL DEFAULT 'queued',
    "payload" JSONB NOT NULL,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "maxRetries" INTEGER NOT NULL DEFAULT 3,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "publish_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "publish_attempts" (
    "id" TEXT NOT NULL,
    "publishJobId" TEXT NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "status" "PublishAttemptStatus" NOT NULL DEFAULT 'started',
    "request" JSONB,
    "response" JSONB,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "publish_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "publish_results" (
    "id" TEXT NOT NULL,
    "publishJobId" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "channel" "PublishChannel" NOT NULL,
    "status" "PublishStatus" NOT NULL,
    "externalPostId" TEXT,
    "externalCreationId" TEXT,
    "containerStatus" TEXT,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "rawResponse" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "publish_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ad_templates" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "objective" TEXT NOT NULL,
    "targetCountry" TEXT NOT NULL DEFAULT 'US',
    "dailyBudgetMinor" BIGINT NOT NULL,
    "currency" "CurrencyCode" NOT NULL DEFAULT 'USD',
    "defaultStatus" TEXT NOT NULL DEFAULT 'PAUSED',
    "placements" JSONB NOT NULL,
    "targeting" JSONB NOT NULL,
    "creativeRules" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ad_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ad_creative_drafts" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "productMappingId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "primaryText" TEXT NOT NULL,
    "headline" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "destinationUrl" TEXT NOT NULL,
    "callToAction" TEXT NOT NULL,
    "rawPayload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ad_creative_drafts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ad_jobs" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "productMappingId" TEXT NOT NULL,
    "adTemplateId" TEXT NOT NULL,
    "status" "AdJobStatus" NOT NULL DEFAULT 'queued',
    "payload" JSONB NOT NULL,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "maxRetries" INTEGER NOT NULL DEFAULT 3,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ad_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ad_attempts" (
    "id" TEXT NOT NULL,
    "adJobId" TEXT NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "status" "AdAttemptStatus" NOT NULL DEFAULT 'started',
    "request" JSONB,
    "response" JSONB,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "ad_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ad_results" (
    "id" TEXT NOT NULL,
    "adJobId" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "campaignId" TEXT,
    "adSetId" TEXT,
    "adCreativeId" TEXT,
    "adId" TEXT,
    "status" "AdResultStatus" NOT NULL,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "rawResponse" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ad_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_alerts" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "supplierCode" "SupplierCode" NOT NULL,
    "supplierProductId" TEXT NOT NULL,
    "productMappingId" TEXT,
    "alertType" "InventoryAlertType" NOT NULL,
    "severity" "InventoryAlertSeverity" NOT NULL,
    "message" TEXT NOT NULL,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_orders" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "shopifyOrderId" TEXT NOT NULL,
    "supplierCode" "SupplierCode" NOT NULL,
    "supplierOrderId" TEXT,
    "totalChargedMinor" BIGINT,
    "currency" "CurrencyCode",
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_tracking" (
    "id" TEXT NOT NULL,
    "supplierOrderId" TEXT NOT NULL,
    "carrier" TEXT,
    "trackingNumber" TEXT,
    "trackingUrl" TEXT,
    "shippedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_tracking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_requests" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "entityType" "ApprovalEntityType" NOT NULL,
    "entityId" TEXT NOT NULL,
    "status" "ApprovalStatus" NOT NULL DEFAULT 'pending',
    "requestedByUserId" TEXT NOT NULL,
    "approvedByUserId" TEXT,
    "rejectedByUserId" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "approval_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "actorKind" "AuditActorKind" NOT NULL,
    "actorId" TEXT NOT NULL,
    "actorLabel" TEXT,
    "action" TEXT NOT NULL,
    "entityType" "AuditEntityType" NOT NULL,
    "entityId" TEXT NOT NULL,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_events" (
    "id" TEXT NOT NULL,
    "jobType" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "eventName" TEXT NOT NULL,
    "eventPayload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "environment_checks" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "environment" "EnvironmentName" NOT NULL,
    "provider" "HealthProvider" NOT NULL,
    "status" "HealthStatus" NOT NULL,
    "summary" TEXT NOT NULL,
    "details" JSONB,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "environment_checks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "connection_health_snapshots" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "provider" "HealthProvider" NOT NULL,
    "status" "HealthStatus" NOT NULL,
    "summary" TEXT NOT NULL,
    "details" JSONB,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "connection_health_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feature_flag_overrides" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "flagName" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "feature_flag_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dead_letter_jobs" (
    "id" TEXT NOT NULL,
    "shopId" TEXT,
    "originalJob" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "errorMessage" TEXT NOT NULL,
    "status" "DeadLetterStatus" NOT NULL DEFAULT 'open',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dead_letter_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "merchants_email_key" ON "merchants"("email");

-- CreateIndex
CREATE UNIQUE INDEX "shops_shopDomain_key" ON "shops"("shopDomain");

-- CreateIndex
CREATE INDEX "shops_merchantId_idx" ON "shops"("merchantId");

-- CreateIndex
CREATE INDEX "oauth_tokens_shopId_idx" ON "oauth_tokens"("shopId");

-- CreateIndex
CREATE UNIQUE INDEX "oauth_tokens_shopId_provider_key" ON "oauth_tokens"("shopId", "provider");

-- CreateIndex
CREATE INDEX "supplier_connections_shopId_idx" ON "supplier_connections"("shopId");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_connections_shopId_supplierCode_key" ON "supplier_connections"("shopId", "supplierCode");

-- CreateIndex
CREATE INDEX "supplier_product_cache_supplierCode_idx" ON "supplier_product_cache"("supplierCode");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_product_cache_supplierCode_supplierProductId_key" ON "supplier_product_cache"("supplierCode", "supplierProductId");

-- CreateIndex
CREATE INDEX "supplier_product_media_supplierProductCacheId_idx" ON "supplier_product_media"("supplierProductCacheId");

-- CreateIndex
CREATE INDEX "supplier_inventory_snapshots_supplierCode_supplierProductId_idx" ON "supplier_inventory_snapshots"("supplierCode", "supplierProductId");

-- CreateIndex
CREATE UNIQUE INDEX "product_scores_supplierCode_supplierProductId_key" ON "product_scores"("supplierCode", "supplierProductId");

-- CreateIndex
CREATE INDEX "shopify_products_shopId_idx" ON "shopify_products"("shopId");

-- CreateIndex
CREATE UNIQUE INDEX "shopify_products_shopId_shopifyProductGid_key" ON "shopify_products"("shopId", "shopifyProductGid");

-- CreateIndex
CREATE INDEX "shopify_variants_shopifyProductId_idx" ON "shopify_variants"("shopifyProductId");

-- CreateIndex
CREATE UNIQUE INDEX "product_mappings_shopifyProductId_key" ON "product_mappings"("shopifyProductId");

-- CreateIndex
CREATE INDEX "product_mappings_shopId_idx" ON "product_mappings"("shopId");

-- CreateIndex
CREATE UNIQUE INDEX "product_mappings_shopId_supplierCode_supplierProductId_key" ON "product_mappings"("shopId", "supplierCode", "supplierProductId");

-- CreateIndex
CREATE INDEX "import_jobs_shopId_status_idx" ON "import_jobs"("shopId", "status");

-- CreateIndex
CREATE INDEX "import_jobs_shopId_createdAt_idx" ON "import_jobs"("shopId", "createdAt");

-- CreateIndex
CREATE INDEX "pricing_rules_shopId_idx" ON "pricing_rules"("shopId");

-- CreateIndex
CREATE INDEX "publish_targets_shopId_channel_idx" ON "publish_targets"("shopId", "channel");

-- CreateIndex
CREATE INDEX "publish_jobs_shopId_status_idx" ON "publish_jobs"("shopId", "status");

-- CreateIndex
CREATE INDEX "publish_attempts_publishJobId_idx" ON "publish_attempts"("publishJobId");

-- CreateIndex
CREATE UNIQUE INDEX "publish_attempts_publishJobId_attemptNumber_key" ON "publish_attempts"("publishJobId", "attemptNumber");

-- CreateIndex
CREATE INDEX "publish_results_publishJobId_idx" ON "publish_results"("publishJobId");

-- CreateIndex
CREATE INDEX "publish_results_shopId_channel_idx" ON "publish_results"("shopId", "channel");

-- CreateIndex
CREATE INDEX "ad_templates_shopId_idx" ON "ad_templates"("shopId");

-- CreateIndex
CREATE INDEX "ad_creative_drafts_shopId_idx" ON "ad_creative_drafts"("shopId");

-- CreateIndex
CREATE INDEX "ad_jobs_shopId_status_idx" ON "ad_jobs"("shopId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ad_attempts_adJobId_attemptNumber_key" ON "ad_attempts"("adJobId", "attemptNumber");

-- CreateIndex
CREATE INDEX "ad_results_adJobId_idx" ON "ad_results"("adJobId");

-- CreateIndex
CREATE INDEX "ad_results_shopId_idx" ON "ad_results"("shopId");

-- CreateIndex
CREATE INDEX "inventory_alerts_shopId_resolvedAt_idx" ON "inventory_alerts"("shopId", "resolvedAt");

-- CreateIndex
CREATE INDEX "supplier_orders_shopId_idx" ON "supplier_orders"("shopId");

-- CreateIndex
CREATE INDEX "approval_requests_shopId_status_idx" ON "approval_requests"("shopId", "status");

-- CreateIndex
CREATE INDEX "audit_logs_shopId_createdAt_idx" ON "audit_logs"("shopId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_entityType_entityId_idx" ON "audit_logs"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "job_events_jobType_jobId_idx" ON "job_events"("jobType", "jobId");

-- CreateIndex
CREATE INDEX "job_events_shopId_createdAt_idx" ON "job_events"("shopId", "createdAt");

-- CreateIndex
CREATE INDEX "environment_checks_shopId_environment_idx" ON "environment_checks"("shopId", "environment");

-- CreateIndex
CREATE INDEX "connection_health_snapshots_shopId_provider_idx" ON "connection_health_snapshots"("shopId", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "feature_flag_overrides_shopId_flagName_key" ON "feature_flag_overrides"("shopId", "flagName");

-- CreateIndex
CREATE INDEX "dead_letter_jobs_shopId_status_idx" ON "dead_letter_jobs"("shopId", "status");

-- CreateIndex
CREATE INDEX "dead_letter_jobs_status_createdAt_idx" ON "dead_letter_jobs"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "shops" ADD CONSTRAINT "shops_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "merchants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oauth_tokens" ADD CONSTRAINT "oauth_tokens_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_connections" ADD CONSTRAINT "supplier_connections_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_product_media" ADD CONSTRAINT "supplier_product_media_supplierProductCacheId_fkey" FOREIGN KEY ("supplierProductCacheId") REFERENCES "supplier_product_cache"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shopify_products" ADD CONSTRAINT "shopify_products_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shopify_variants" ADD CONSTRAINT "shopify_variants_shopifyProductId_fkey" FOREIGN KEY ("shopifyProductId") REFERENCES "shopify_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_mappings" ADD CONSTRAINT "product_mappings_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_mappings" ADD CONSTRAINT "product_mappings_shopifyProductId_fkey" FOREIGN KEY ("shopifyProductId") REFERENCES "shopify_products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_jobs" ADD CONSTRAINT "import_jobs_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_rules" ADD CONSTRAINT "pricing_rules_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publish_targets" ADD CONSTRAINT "publish_targets_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publish_jobs" ADD CONSTRAINT "publish_jobs_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publish_attempts" ADD CONSTRAINT "publish_attempts_publishJobId_fkey" FOREIGN KEY ("publishJobId") REFERENCES "publish_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publish_results" ADD CONSTRAINT "publish_results_publishJobId_fkey" FOREIGN KEY ("publishJobId") REFERENCES "publish_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ad_templates" ADD CONSTRAINT "ad_templates_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ad_jobs" ADD CONSTRAINT "ad_jobs_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ad_jobs" ADD CONSTRAINT "ad_jobs_adTemplateId_fkey" FOREIGN KEY ("adTemplateId") REFERENCES "ad_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ad_attempts" ADD CONSTRAINT "ad_attempts_adJobId_fkey" FOREIGN KEY ("adJobId") REFERENCES "ad_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ad_results" ADD CONSTRAINT "ad_results_adJobId_fkey" FOREIGN KEY ("adJobId") REFERENCES "ad_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_alerts" ADD CONSTRAINT "inventory_alerts_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_tracking" ADD CONSTRAINT "supplier_tracking_supplierOrderId_fkey" FOREIGN KEY ("supplierOrderId") REFERENCES "supplier_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "environment_checks" ADD CONSTRAINT "environment_checks_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connection_health_snapshots" ADD CONSTRAINT "connection_health_snapshots_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feature_flag_overrides" ADD CONSTRAINT "feature_flag_overrides_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dead_letter_jobs" ADD CONSTRAINT "dead_letter_jobs_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE SET NULL ON UPDATE CASCADE;
