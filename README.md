# Shopify Supplier-to-Meta Ads SaaS App

Embedded Shopify SaaS for dropshipping merchants:

- multi-supplier product search (AliExpress, CJ, Spocket, AutoDS, Zendrop + a dev mock)
- one-click Shopify import with pricing rules
- Facebook & Instagram organic publishing
- Meta ad creation (paused by default for merchant review)
- inventory, pricing, and tracking sync

This repository is a **TypeScript monorepo** scaffolded with pnpm workspaces and Turborepo.
See `docs/architecture.md` for the Phase 1 plan and `CLAUDE.md` for engineering standards.

## Requirements

- Node.js `>= 20.11.0` (use `nvm use` to match `.nvmrc`)
- pnpm `>= 9.0.0` (`corepack enable` is fine)
- Docker + Docker Compose (for local Postgres and Redis)

## Quick start

```bash
# install workspace deps
pnpm install

# bring up local infra (Postgres + Redis)
pnpm infra:up

# copy env template
cp .env.example .env

# run lint + typecheck across the workspace
pnpm lint
pnpm typecheck
```

> Phase 1 only ships the workspace skeleton. Apps and packages land in subsequent phases — see `docs/architecture.md` for the build order.

## Repository layout

```
apps/
  api/          # Fastify HTTP API + webhooks      (Phase 1, step 9)
  workers/      # BullMQ consumers + schedulers    (Phase 1, step 10)
  admin-web/    # Embedded Shopify Polaris UI      (Phase 1, step 11)
packages/
  domain/       # Zod schemas, entities, events
  connectors/   # Supplier connector contract + impls (mock, cj, spocket, autods, zendrop, aliexpress)
  shopify/      # OAuth, GraphQL Admin client, webhook HMAC
  meta/         # Graph API, FB/IG publish, Marketing API (ads paused-by-default)
  db/           # Prisma schema, migrations, repositories
  queue/        # Queue abstraction + BullMQ adapter
  config/       # Env validation, feature flags, secret encryption
  observability/# Pino logger, OTel, audit-log writer
  ui/           # Shared Polaris components for admin-web
infra/docker/   # Local Postgres + Redis compose
docs/           # product-spec, architecture, adapters
```

## Scripts

| Script              | What it does                                      |
| ------------------- | ------------------------------------------------- |
| `pnpm dev`          | Run dev tasks across the workspace                |
| `pnpm build`        | Build all packages                                |
| `pnpm lint`         | ESLint across the workspace                       |
| `pnpm typecheck`    | TypeScript strict typecheck                       |
| `pnpm test`         | Run package tests                                 |
| `pnpm format`       | Prettier write                                    |
| `pnpm format:check` | Prettier check                                    |
| `pnpm infra:up`     | Start Postgres + Redis via Docker Compose         |
| `pnpm infra:down`   | Stop local infra                                  |
| `pnpm infra:logs`   | Tail logs for local infra                         |

## License

Proprietary — all rights reserved.
