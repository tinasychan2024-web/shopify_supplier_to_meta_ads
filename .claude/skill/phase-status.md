---
name: phase-status
description: Quickly tell the user what's complete vs stubbed across the 5 phases. Use when the user asks "where are we?", "what's done?", or "what's still missing?".
---

# Skill: Phase Status

Single source of truth for what's wired up vs what's still a dev-mode/stub. Cross-reference `docs/architecture.md` for the canonical phase build order.

## Phase 1 — Repo skeleton ✅

- pnpm 9 + Turborepo monorepo
- Strict TypeScript everywhere (`tsconfig.base.json`)
- ESLint + Prettier
- Docker Compose: Postgres 16 + Redis 7
- CI lint+typecheck workflow

## Phase 2 — Compileable monorepo ✅

- 14 packages + 3 apps, all wired
- Real Shopify webhook HMAC verifier
- Paused-by-default ads invariant locked in types
- BullMQ adapter + idempotency store

## Phase 3 — Internal alpha (end-to-end import) ✅

- Mock supplier connector returns 3 fixtures
- `MockShopifyImportAdapter` synthesises GIDs (no real Shopify writes yet — see "What's still stubbed")
- ImportJob → `JobEvent` → `AuditLog` → `ProductMapping` persisted
- Admin UI: Search → Detail → Import → Import Detail (live polling) → Job Timeline → Audit
- Tests: pricing rule, mock connector, import service, webhook HMAC

## Phase 4 — Operational beta ✅

- Facebook Page publishing via Graph API (dev-mode fallback when no token)
- Instagram Business container/publish with bounded polling, ERROR/EXPIRED/timeout handling
- `PublishJob` / `PublishAttempt` / `PublishResult` rows
- `POST /api/jobs/:type/:id/retry` with eligibility checks
- Inventory sync opens/resolves alerts via mock supplier snapshots
- Connection health snapshots across shopify / meta / supplier
- Tests: content prep, IG state machine, retry eligibility

## Phase 5 — Pre-release SaaS ✅

- `MetaAdsAdapter` running campaign → ad set → creative → ad in order
- `status=PAUSED` forced at every Marketing API level (pinned in adapter test)
- Mid-pipeline failure → `partial` with surviving hierarchy IDs persisted
- Ad-create requires approval — never enqueues directly
- Operator approval queue (approve/reject + reason → audit log)
- Environment-check page (DB pinged for real, providers evaluated against env)
- Tests: paused invariant, partial-failure hierarchy preservation, approval transitions

## What's still deliberately stubbed

| Surface | State | Where to fix |
|---|---|---|
| Real Shopify OAuth + App Bridge session-token verification | Header-based dev session | `apps/api/src/session.ts` + `packages/shopify/src/oauth.ts` |
| Real Shopify GraphQL `productCreate` | `MockShopifyImportAdapter` returns synthetic GIDs | `packages/shopify/src/import-adapter.ts` `GraphQLShopifyImportAdapter` |
| Real CJ / Spocket / AutoDS / Zendrop / AliExpress API calls | Stubs throw `not_implemented` | `packages/connectors/<slug>/src/connector.ts` (run skill `implement-supplier`) |
| Multi-image / video / carousel publishing | Single-image only | `packages/meta/publish-{facebook,instagram}/src/service.ts` |
| Live ad activation flow | `paused`-only by design — operators flip in Meta Ads Manager | n/a (deliberate) |
| Sentry + OTel SDK init | Hooks scaffolded, SDK not auto-init'd | `packages/observability/src/tracing.ts` |
| Tracking sync worker | Stub | `apps/workers/src/processors/tracking-sync.ts` |
| Dead-letter replay processor | Stub | `apps/workers/src/processors/dead-letter-replay.ts` |
| Billing | None | n/a (post-MVP) |

## What runs without external accounts

Everything in Phases 1–5. Dev-mode adapters at every external boundary (Shopify, Meta FB, Meta IG, Meta Marketing API) produce deterministic synthetic IDs so the entire UI flow plus DB state machine is exercisable locally. See `.claude/setup/local.md`.

## Output format when asked

When the user asks for a status snapshot, respond with:
1. Phase ✅/⏳ markers (5 lines).
2. The "still stubbed" table above, abbreviated.
3. **Don't** dump tests, file counts, or design rationales unless asked.
