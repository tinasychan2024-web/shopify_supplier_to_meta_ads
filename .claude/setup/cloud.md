# Cloud Setup

Reference deployment topology + concrete options. The app is infrastructure-agnostic — there's nothing in the code that requires a specific cloud. Pick whichever stack matches your team.

## Topology

```
                           ┌───────────────────────────────┐
                           │  Shopify merchant browser     │
                           └──────────────┬────────────────┘
                                          │ embedded iframe
                                          ▼
                           ┌───────────────────────────────┐
                           │  CDN (Cloudflare / CloudFront)│
                           │  serves apps/admin-web/dist   │
                           └──────────────┬────────────────┘
                                          │ /api/*  /auth/*
                                          ▼
            ┌─────────────────────────────────────────────────┐
            │  apps/api  (Fastify, stateless, autoscale)      │  ◄──── Shopify webhooks
            │  - 1 replica per ~50 RPS sustained              │       (HMAC-verified, 202)
            └────┬───────────────────┬────────────────────────┘
                 │ Prisma             │ BullMQ enqueue
                 ▼                    ▼
      ┌──────────────────┐    ┌────────────────────┐
      │  Postgres 16     │    │  Redis 7           │
      │  HA + backups    │    │  HA, AOF, no evict │
      └──────────────────┘    └────────┬───────────┘
                                       │
                                       ▼
            ┌─────────────────────────────────────────────────┐
            │  apps/workers  (BullMQ consumer, autoscale)     │
            │  - independent of API replicas                  │
            │  - one process per concurrency=4 worker        │
            └────┬────────────────────────────────────────────┘
                 │ outbound
                 ▼
       ┌─────────────────────────────────────────────────────┐
       │ Shopify Admin GraphQL │ Meta Graph API │ Suppliers  │
       └─────────────────────────────────────────────────────┘
```

## Three deployable artifacts

| Artifact | What it does | State | Scaling axis |
|---|---|---|---|
| `apps/api` | HTTP + webhooks. Returns 202 + jobId for async work. | Stateless | RPS |
| `apps/workers` | Consumes BullMQ jobs. Calls Shopify/Meta/suppliers. | Stateless | Job throughput |
| `apps/admin-web` | Vite-built SPA. Served as static files. | Static | CDN-cached |

`packages/db` runs migrations as a one-shot job at deploy time (`prisma:migrate:deploy`).

## Concrete deployment options

### Option A — Render (easiest, single-team friendly)

| Service | Render type | Notes |
|---|---|---|
| `api` | Web Service (Node) | Build: `pnpm install && pnpm --filter @ssa/api build`; Start: `pnpm --filter @ssa/api start` |
| `workers` | Background Worker | Same build; Start: `pnpm --filter @ssa/workers start` |
| `admin-web` | Static Site | Build: `pnpm install && pnpm --filter @ssa/admin-web build`; publish dir: `apps/admin-web/dist` |
| Postgres | Render Postgres | Pro plan for HA |
| Redis | Render Key-Value | persistence: AOF |

Connect them with a Render `render.yaml` — one repo, one IaC file. Migrate-on-deploy via a Pre-Deploy Command on the api service: `pnpm --filter @ssa/db prisma:migrate:deploy`.

### Option B — Fly.io (per-region, edge-friendly)

| App | `fly.toml` | Notes |
|---|---|---|
| `ssa-api` | `[processes] api="pnpm --filter @ssa/api start"` | scale to N machines per region |
| `ssa-workers` | `[processes] worker="pnpm --filter @ssa/workers start"` | separate app from api |
| `ssa-admin-web` | static via `flyctl deploy` of a tiny nginx image OR served from CDN |
| Postgres | `fly postgres create` | HA cluster |
| Redis | Upstash via `fly redis create` (or external Upstash) | |

Connect via Fly secrets (`flyctl secrets set DATABASE_URL=…`) — `.env` is **not** copied into the build.

### Option C — AWS (production-grade)

| Component | AWS service |
|---|---|
| `api` + `workers` | ECS Fargate (separate task definitions, separate services, same image) |
| `admin-web` | S3 + CloudFront |
| Postgres | RDS for Postgres 16 (Multi-AZ) |
| Redis | ElastiCache for Redis 7 (cluster mode + AOF) |
| Secrets | Secrets Manager (encryption keys, API tokens) |
| Logging | CloudWatch + OTel collector → Honeycomb/Datadog |
| Migrations | Run as a one-shot Fargate task on deploy |
| Image registry | ECR |

Build a single Docker image for both api and workers; the only difference is the entrypoint / `CMD`. Example:

```dockerfile
# Dockerfile (root)
FROM node:20-alpine AS base
RUN corepack enable
WORKDIR /app
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json turbo.json tsconfig.base.json ./
COPY apps ./apps
COPY packages ./packages
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @ssa/db prisma:generate
RUN pnpm build
CMD ["node", "apps/api/dist/index.js"]
```

`workers` task overrides `CMD` to `node apps/workers/dist/index.js`. Migrations: ECS RunTask with `npx prisma migrate deploy`.

### Option D — GCP (Cloud Run + Cloud SQL)

| Component | GCP service |
|---|---|
| `api` | Cloud Run (HTTPS, autoscale to zero) |
| `workers` | Cloud Run jobs / Cloud Run service with min-instances=1 (BullMQ requires a long-lived consumer) |
| `admin-web` | Cloud Storage + Cloud CDN |
| Postgres | Cloud SQL Postgres |
| Redis | Memorystore for Redis |
| Secrets | Secret Manager |

Cloud Run scale-to-zero is fine for the API (cold start ~1–2s). For workers, set `min-instances=1` so BullMQ keeps draining the queue.

## Required env in any cloud

Beyond what `.env.example` lists, production needs:

- `NODE_ENV=production`
- `SECRET_ENCRYPTION_KEYS` — 32-byte base64, **never** the dev value
- `DATABASE_URL` — from your managed Postgres, with `?sslmode=require`
- `REDIS_URL` — `rediss://` if your provider does TLS
- `ADMIN_WEB_BASE_URL` — your CDN domain (used for CORS allowlist)
- `APP_BASE_URL` — your api public hostname
- `SHOPIFY_*`, `META_*` — real credentials when available
- `SENTRY_DSN`, `OTEL_EXPORTER_OTLP_ENDPOINT` — observability backends
- `JOB_MAX_RETRIES` — typically 3–5 in prod
- `IG_PUBLISH_MAX_WAIT_MS` — increase to 180000+ for long-form image sizes

## Migrations on deploy

Run `pnpm --filter @ssa/db prisma:migrate:deploy` **before** rolling new api/workers tasks in. The command is idempotent. Order matters because:

- `prisma:migrate:deploy` applies any new SQL.
- New api/workers code may rely on columns that don't yet exist if you reverse the order.

Two-phase strategy for breaking schema changes (rename, drop, narrow): see `.claude/skill/db-migrate.md`.

## Rolling out

For a small team:

1. PR merges → CI builds image, runs `pnpm test && pnpm lint && pnpm typecheck`.
2. CI runs `prisma migrate deploy` against staging.
3. CI deploys api + workers to staging.
4. Run the smoke from `.claude/skill/e2e-smoke.md` against staging.
5. Manual approve → promote image to prod.
6. CI runs `prisma migrate deploy` against prod.
7. CI rolls api + workers to prod (rolling, not blue/green — the dev-mode pattern means partial rollouts don't break correctness).

## Cost-aware sizing for ~100 merchants

| Component | Size | Why |
|---|---|---|
| api | 2× small (e.g. 0.5 vCPU, 512MB) | Most calls are 202s; CPU is mostly Zod parsing |
| workers | 2× small | Concurrency 4 per process; the bottleneck is upstream APIs |
| Postgres | 1 vCPU, 2GB, 50GB SSD | Audit logs and JobEvents grow; partition or prune after 90d |
| Redis | 256MB | BullMQ queues + idempotency keys |
| Admin web | CDN only | Tens of dollars / month |

Scale up when:

- API p95 latency on `/api/suppliers/search` exceeds 800ms (waiting on supplier upstream — fix by parallel-fanning out, not adding api replicas)
- Workers' BullMQ "waiting" count is consistently > 50 (add worker replicas)
- Postgres connections approaching `DATABASE_POOL_MAX × replicas` (raise pool, or add a pgbouncer)

## Backups + DR

- **Postgres**: enable PITR on your managed service. Daily logical backups via `pg_dump` to S3-compatible storage as a belt-and-braces measure.
- **Redis**: AOF-only is enough — the queue can be rebuilt by re-enqueueing jobs from `ImportJob`/`PublishJob`/`AdJob` rows in `queued`/`processing` state on api startup (already the design).
- **Encryption keys**: store the active key in Secrets Manager. Rotate by appending a new key in front of the comma-separated list; old keys still decrypt.

## Observability checklist

- Pino → stdout (Cloud Run, Render, ECS all capture this; ship to Loki / CloudWatch / Datadog).
- Sentry: set `SENTRY_DSN` once you wire `@sentry/node` into `packages/observability`.
- OTel: set `OTEL_EXPORTER_OTLP_ENDPOINT` once you wire `@opentelemetry/sdk-node`.
- Health: `/health` always 200, `/ready` 200 only when DB ping succeeds.
- Use `correlationId` header (set by `genReqId`) for log/trace correlation — already wired in Fastify.

## Webhook URL

Shopify expects HTTPS for webhook delivery. Configure your app's webhook subscriptions to point at:

- `https://api.<your-domain>/webhooks/shopify/products`
- `https://api.<your-domain>/webhooks/shopify/orders`
- `https://api.<your-domain>/webhooks/shopify/app/uninstalled`

Each route raw-body-verifies the HMAC and enqueues `shopify.webhook.process`. The implementation is real — you just need a public HTTPS endpoint.

## Domains

- `api.<your-domain>` → api service
- `<your-domain>` or `app.<your-domain>` → admin-web CDN (the embedded app loads from here)
- `<your-domain>/auth/shopify/callback` → must match the redirect URL configured in your Shopify Partner app
- `<your-domain>/auth/meta/callback` → must match the redirect URL configured in your Meta Developer app
