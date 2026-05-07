# Architecture — Phase 1

> Authoritative reference for current scaffolding decisions. Source of truth for
> structure; the developer handoff doc is the source of truth for product intent.

## High-level shape

- **TypeScript monorepo**: pnpm workspaces + Turborepo.
- **3 apps**: `apps/api` (Fastify HTTP + webhooks), `apps/workers` (BullMQ
  consumers + schedulers), `apps/admin-web` (embedded Shopify Polaris UI).
- **Domain libraries** in `packages/*`. No app contains business rules or
  external-API clients directly — apps compose libraries.

## Apps

| App         | Responsibility                                                                    | Dependencies            |
| ----------- | --------------------------------------------------------------------------------- | ----------------------- |
| `api`       | Auth, internal REST, webhook receivers (raw-body HMAC), enqueue jobs, return 202s | domain, db, queue, shopify, meta, observability, config |
| `workers`   | Consume jobs (import, publish, ads, sync), retry, DLQ, scheduled syncs            | domain, db, queue, connectors, shopify, meta, observability, config |
| `admin-web` | Embedded UI (Polaris + App Bridge). Talks only to `api`.                          | ui, domain (types only) |

## Packages

- `domain` — entity types, Zod schemas, event-name constants, business rules
  (pricing, eligibility). No I/O. Single source of truth for shape.
- `connectors/core` — `SupplierConnector` interface + shared mappers + contract
  test suite.
- `connectors/{mock,cj,spocket,autods,zendrop,aliexpress}` — one folder per supplier. Phase
  1 ships interface + credentials model + rate-limit shape; full impls land in
  later phases (per-supplier feature flag gates each one).
- `shopify` — OAuth/session, GraphQL Admin client, webhook HMAC verifier, import
  primitives. **GraphQL Admin only** for MVP.
- `meta/{graph,publish-facebook,publish-instagram,ads}` — Graph client, FB/IG
  publishing, Marketing API. Ads default to `PAUSED` at the lowest level.
- `db` — Prisma schema, migrations, tenancy-scoped repositories, encrypted-column
  helpers.
- `queue` — Queue abstraction (BullMQ adapter), idempotency-key store, DLQ
  helpers, correlation-ID propagation.
- `config` — Zod env loader, feature flags, AES-256-GCM secret encryption with a
  KMS-ready seam.
- `observability` — Pino logger factory, OpenTelemetry hooks, Sentry-ready error
  reporter, audit-log writer.
- `ui` — Shared Polaris components consumed by `admin-web`.

## Key decisions (locked)

| Question                       | Decision                                                                  |
| ------------------------------ | ------------------------------------------------------------------------- |
| Package manager / build        | pnpm 9 + Turborepo 2                                                      |
| Node                           | 20.11.x (`.nvmrc`)                                                        |
| API framework                  | Fastify                                                                   |
| Queue                          | BullMQ (Redis) for MVP, abstracted so RabbitMQ is a swap                  |
| DB                             | Postgres 16 + Prisma                                                      |
| Frontend                       | React + TypeScript + Polaris + App Bridge (SPA)                           |
| Suppliers in v1                | mock, cj, spocket, autods, zendrop, aliexpress (gated by per-shop flag)   |
| Shopify install                | Classic OAuth, with seam to managed install later                         |
| Shopify API surface            | GraphQL Admin only                                                        |
| Currency                       | `Money { amount: bigint-minor, currency: ISO-4217 }`; USD default, no FX  |
| Dead-letter UX                 | Surfaced in merchant Publish/Ads centers + operator panel from day one    |
| Secrets at rest                | AES-256-GCM, key from env in MVP, KMS-ready seam                          |
| Ads default                    | `PAUSED` (enforced in `packages/meta/ads`, not by callers)                |

## Meta OAuth scope set

Baseline + publish + ads. `pages_manage_posts` and `instagram_content_publish`
require **Advanced Access via App Review**; UI must degrade gracefully on shops
that haven't passed review yet.

```
public_profile,email,business_management,
pages_show_list,pages_read_engagement,pages_manage_posts,pages_manage_metadata,
instagram_basic,instagram_content_publish,
ads_management,ads_read
```

`catalog_management` is deferred to a later phase but reserved here.

## Phase build order

- ✅ **Phase 1** — Repo skeleton, env, infra
- ✅ **Phase 2** — Compileable monorepo: all packages and apps with placeholder
  bodies, real webhook HMAC, paused-by-default ads invariant locked in types
- ✅ **Phase 3** — Internal alpha end-to-end: real DB session, ImportJob model,
  Shopify import adapter (mock for alpha + GraphQL stub), import worker
  persisting `ShopifyProduct` + `ProductMapping` + `JobEvent` + `AuditLog`,
  admin UI wired to live API (search → detail → import → import detail with
  live polling → job timeline → audit), Vitest tests for pricing/connector/
  import/webhook
- ✅ **Phase 4** — Operational beta:
  - Facebook Page publishing via Graph API (dev-mode fallback synthesises
    external IDs when no `META_PAGE_ACCESS_TOKEN` is configured)
  - Instagram Business container/publish with bounded polling, IN_PROGRESS →
    FINISHED → media_publish flow, ERROR/EXPIRED handling, timeout state
  - Persisted `PublishJob` / `PublishAttempt` / `PublishResult` rows with
    request, response, error code, and container status
  - `POST /api/jobs/:type/:id/retry` with explicit eligibility (failed|timeout
    + under retryCount cap)
  - Inventory sync worker compares snapshots, opens `out_of_stock` alerts when
    all variants are out, and resolves them when stock returns
  - Connection-health evaluator + persistent snapshots across shopify / meta /
    supplier providers, surfaced in the admin UI
- ✅ **Phase 5** — Pre-release SaaS:
  - Ad template CRUD with the PAUSED-only invariant enforced server-side
  - `MetaAdsAdapter` running campaign → ad set → creative → ad in order, with
    every successful step's external id persisted before the next call so a
    mid-pipeline failure surfaces as `partial` (not `failed`) with the
    hierarchy preserved
  - `status=PAUSED` forced at every Marketing API level it can be set on; a
    Vitest pins this in the adapter test
  - Approval workflow gating: ad-create never enqueues the worker directly —
    it creates an `AdJob` + pending `ApprovalRequest`, and only the operator's
    approve action enqueues `meta.ad.create`
  - Operator approval queue page with approve/reject actions, reasons
    captured in audit logs
  - Environment-check page that pings DB + queue and surfaces per-provider
    config status across all environments
  - Dev-mode adapter for ads mirrors the publishers — synthetic hierarchy IDs
    let the entire flow run without app-review-gated tokens

## Open assumptions

- Hosting is unchosen; Phase 1 stays infra-agnostic with Docker Compose for
  local dev.
- Billing model is shaped to accept Shopify Billing API later; no billing code
  in Phase 1.
- App Review submission strategy is owned outside this repo; the codebase is
  designed to degrade gracefully when scopes are not yet granted.
