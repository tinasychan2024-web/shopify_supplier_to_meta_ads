# Production Checklist

Gates that must be true before pointing real merchant traffic at this app. Items are roughly in dependency order — earlier items unblock later ones.

## Code maturity

- [ ] **Phases 1–5 complete** — see `.claude/skill/phase-status.md`. ✅ already true.
- [ ] **Stubbed connectors implemented** for the suppliers you're shipping with. The connector packages have credentials + rate-limit shapes but stub bodies; see `.claude/skill/implement-supplier.md`.
- [ ] **Live `GraphQLShopifyImportAdapter`** — Phase 3 still mock-only. Implement `productCreate` + `productVariantsBulkCreate` + media upload in `packages/shopify/src/import-adapter.ts`.
- [ ] **Real Shopify OAuth + App Bridge session-token verification** — replace the `x-ssa-shop-id` dev session in `apps/api/src/session.ts` with proper JWT verification of the App Bridge session token.
- [ ] **Pre-deploy tests green** — `pnpm test && pnpm lint && pnpm typecheck` in CI.

## Shopify Partner readiness

- [ ] **Partner account** with a published app or distributed link
- [ ] App URL = your production admin-web domain, redirect URL = `https://api.<your-domain>/auth/shopify/callback`
- [ ] **Webhook subscriptions** configured: `products/create`, `products/update`, `products/delete`, `orders/create`, `orders/updated`, `app/uninstalled`
- [ ] **Webhook signing secret** matches `SHOPIFY_WEBHOOK_SECRET`
- [ ] **App scopes** match `SHOPIFY_APP_SCOPES` (the `.env.example` set is sane defaults)
- [ ] **App listing assets** (icon, screenshots, privacy policy URL, support contact) — required by Shopify App Store if listed publicly
- [ ] If using **Managed Installation**, the `application_url` setting is correct; otherwise the classic OAuth install URL works as wired

## Meta App Review

- [ ] **Meta for Developers** Business app created
- [ ] Products added: Facebook Login for Business, Instagram, Marketing API
- [ ] **App Review submitted** for each Advanced Access scope you actually use:
  - `pages_manage_posts` — for Phase 4 Facebook publishing
  - `instagram_content_publish` — for Phase 4 Instagram publishing
  - `ads_management` — for Phase 5 Meta ads creation
- [ ] **Long-lived Page tokens** stored encrypted (not in `.env`; via `OAuthToken` table after OAuth flow completes)
- [ ] **PUBLIC_MEDIA_BASE_URL** points at a reachable CDN/bucket — Meta fetches images from here for Instagram

## Secrets + encryption

- [ ] `SECRET_ENCRYPTION_KEYS` is a real 32-byte key generated with `openssl rand -base64 32`, **not** the placeholder
- [ ] Key is stored in your provider's secret manager, not committed and not in plain `.env`
- [ ] **Key rotation plan** documented (rotate by prepending a new key — old keys still decrypt)
- [ ] All credentials columns (`OAuthToken.accessTokenCipher`, `SupplierConnection.credentialsCipher`) are populated via `SecretBox.encrypt`, never written cleartext

## Database

- [ ] Managed Postgres 16 with **HA / Multi-AZ** + automatic backups
- [ ] **PITR (point-in-time recovery)** enabled — at least 7 days
- [ ] Daily `pg_dump` to S3 (defence in depth)
- [ ] **`prisma migrate deploy`** runs as a pre-deploy step in CI/CD; no `migrate dev` in prod
- [ ] Connection pool sized: `DATABASE_POOL_MAX × replicas ≤ Postgres max_connections × 0.7` (leaves headroom for migrations + manual queries)
- [ ] **Audit log retention** policy: at minimum 90 days, ideally indefinite. Add a partitioning or archival strategy if `audit_logs` exceeds ~10M rows
- [ ] **JobEvent retention**: 30–90 days, then archival or delete

## Queue + workers

- [ ] Redis with **AOF persistence** + `maxmemory-policy: noeviction` (BullMQ requires this)
- [ ] Workers run with **min-instances ≥ 1** in any scale-to-zero environment
- [ ] **`JOB_MAX_RETRIES = 3`** at minimum; backoff configured (`QUEUE_DEFAULT_BACKOFF_MS = 15000`)
- [ ] **Dead-letter queue** monitored (a future operator UI page; for now query `dead_letter_jobs` directly)
- [ ] Worker concurrency tuned: default 4 per process, raise carefully — Meta + Shopify rate-limit per app, not per worker

## Observability

- [ ] **Pino logs** → stdout → log aggregator (Datadog / CloudWatch / Loki)
- [ ] **Correlation IDs** propagate from API request → enqueued job → worker log line
- [ ] **Sentry** configured with `SENTRY_DSN` and the SDK actually initialized in `apps/api/src/index.ts` and `apps/workers/src/index.ts` (currently a no-op hook)
- [ ] **OpenTelemetry** traces enabled (`@opentelemetry/sdk-node` wired into `packages/observability/src/tracing.ts`)
- [ ] Alerts on:
  - `/ready` failing for > 1 min
  - BullMQ `waiting` count > N for > 5 min
  - Worker error rate > 5% for > 5 min
  - Postgres connection saturation > 80%

## Security

- [ ] **CORS allowlist** trimmed to your admin-web domain only — `apps/api/src/server.ts` reads `ADMIN_WEB_BASE_URL`
- [ ] **Helmet** is registered (already wired) — confirm CSP rules match your CDN
- [ ] **Webhook HMAC verification** is real and active for every Shopify webhook route — confirmed via the webhook test in `packages/shopify/__tests__/import-service.test.ts`
- [ ] **Rate limiting** on `/api/*` (add `@fastify/rate-limit`) — not yet wired
- [ ] **Per-shop tenancy** boundary verified — every repository function takes `shopId` as the first argument; cross-tenant leakage requires deliberate misuse
- [ ] **No `console.log` of secrets** — Pino's `redact` config in `packages/observability/src/logger.ts` covers `*.accessToken`, `*.apiKey`, `*.clientSecret`, etc.
- [ ] **Encrypted at rest** — Postgres + Redis + S3-compatible bucket all use provider-default disk encryption
- [ ] **TLS everywhere** — api, admin-web, Postgres, Redis. No plaintext `redis://` URLs in prod

## Safety defaults

- [ ] **Imports default to `DRAFT`** (`IMPORTS_DEFAULT_STATUS=DRAFT`) — no accidental product live-publish
- [ ] **Ads default to `PAUSED`** (`ADS_DEFAULT_STATUS=PAUSED`) — invariant pinned in `packages/meta/ads/__tests__/service.test.ts`. Don't loosen this without an audit.
- [ ] **Approval workflow gating** for ad creation — every `meta.ad.create` job is preceded by a pending `ApprovalRequest`. Don't bypass.
- [ ] **No automatic ad activation** — humans flip to `ACTIVE` in Meta Ads Manager

## Operational

- [ ] **Operator runbook** for: failed publish job, failed ad job, dead-letter replay, rotating Meta tokens, rotating encryption key
- [ ] **Support inbox** wired into the Shopify app listing
- [ ] **Status page** (UptimeRobot / BetterStack / similar)
- [ ] **On-call rotation** for the first 30 days post-launch
- [ ] **Privacy + terms pages** linked in the admin-web footer and Shopify app listing
- [ ] **GDPR / data deletion** — `app/uninstalled` webhook is wired; confirm it triggers shop data soft-delete or scheduled hard-delete per your policy

## Pre-launch smoke against prod

Run `.claude/skill/e2e-smoke.md` against the production URL with **a sandbox shop** before the first real merchant installs. The dev-mode adapters degrade gracefully on missing creds, so a partial smoke (e.g. real Shopify, dev-mode Meta until App Review approves) is a valid intermediate state.

## Day-1 posture

The conservative stance for launch:

- Suppliers: `mock` disabled in prod. Real suppliers (start with one, add more incrementally).
- Imports: default to `DRAFT`.
- Publishing: enabled.
- Ads: **enabled but always paused**. Approval queue is the only path. The first 50 ads should be eyeballed by a human before approval.
- DLQ: alert at 1 entry. Investigate every one for the first month.
- Per-merchant rate limit: 100 imports/day. Raise based on usage.

Once you're confident the queues are draining cleanly and the audit trail is meaningful, relax the limits.
