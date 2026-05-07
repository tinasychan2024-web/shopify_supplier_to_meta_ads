# Local Setup

Boot the full stack on your laptop in under 5 minutes. **No external accounts required** — every external boundary has a dev-mode fallback that produces deterministic synthetic IDs.

## Prerequisites

| Tool | Version | Why |
|---|---|---|
| Node.js | `>= 20.11.0` (use `nvm use`) | Runtime for api/workers, Vite for admin-web |
| pnpm | `>= 9` (`corepack enable`) | Workspace package manager (pinned in `package.json`) |
| Docker + Compose | latest | Postgres 16 + Redis 7 |
| `openssl` | any | Generate the encryption key |
| `jq` (optional) | latest | Pretty-print API responses during smoke tests |

## One-time setup

```bash
cd "/path/to/Shopify Supplier-to-Meta Ads SaaS App"

# 1. Toolchain
nvm use                          # picks up 20.11 from .nvmrc
corepack enable                  # enables pnpm 9 from packageManager field

# 2. Workspace deps
pnpm install

# 3. Local infra
pnpm infra:up                    # starts ssa-postgres + ssa-redis, healthchecks them

# 4. Env
cp .env.example .env
echo "SECRET_ENCRYPTION_KEYS=$(openssl rand -base64 32)" >> .env
# (then open .env and replace the placeholder line, or rely on the appended one)

# 5. DB + seed data
pnpm --filter @ssa/db prisma:generate
pnpm --filter @ssa/db prisma:migrate:dev --name init
pnpm --filter @ssa/db db:seed
```

The seed creates: a dev `Merchant`, a `Shop` with domain `dev-store.myshopify.com`, a mock `SupplierConnection`, a default `PricingRule` (2.5× markup, .99 rounding), and default Facebook + Instagram `PublishTarget` rows.

## Run

Three terminals:

```bash
# Terminal 1 — API
pnpm --filter @ssa/api dev
# logs:  api listening port=3000 suppliers=["mock"]

# Terminal 2 — workers
pnpm --filter @ssa/workers dev
# logs:  workers ready  suppliers=["mock"] fbMode=dev igMode=dev adsMode=dev

# Terminal 3 — admin-web
pnpm --filter @ssa/admin-web dev
# logs:  Local:   http://localhost:5173/
```

Open http://localhost:5173. The dev session is preset to `dev-store.myshopify.com` via `localStorage`.

## Drive the full flow

1. **Supplier Search** → search `lamp` → click a hit
2. **Product Review** → pick `Draft` → **Import to Shopify**
3. **Import Detail** auto-polls; status moves `queued → processing → completed` within 2–3 seconds
4. **Publish Center** → **New publish** → pick the imported product + Facebook → submit
5. **Publish Result Detail** auto-polls; status moves to `published` with a synthetic `${pageId}_DEV-…` post id
6. **Inventory Alerts** → **Run inventory sync** → mock connector returns snapshots; alerts are created/resolved
7. **Connections Health** → **Re-validate** → see DB ✅, queue ✅, others ⚠ (no creds)
8. **Ad Templates** → **New template** → fill in name + objective + budget → submit
9. **Ads Center** → **New ad** → pick mapping + template → submit. Job is **queued**, no worker runs yet
10. **Approvals** → click **Approve** on the pending row → worker picks it up
11. **Ad Job Detail** auto-polls; status moves to `paused` with four synthetic hierarchy IDs

The whole loop takes ~30 seconds end-to-end.

## Verify

```bash
# Tests across all phases
pnpm test

# Lint + typecheck
pnpm lint
pnpm typecheck

# Health
curl -s http://localhost:3000/health
curl -s http://localhost:3000/ready
```

For a scripted end-to-end smoke, see `.claude/skill/e2e-smoke.md`.

## Useful commands

| What | Command |
|---|---|
| Stop infra | `pnpm infra:down` |
| Tail Postgres + Redis | `pnpm infra:logs` |
| Open Prisma Studio | `pnpm --filter @ssa/db prisma:studio` |
| Reset DB to seed state | `pnpm --filter @ssa/db prisma migrate reset` then `pnpm --filter @ssa/db db:seed` |
| Type-check one package | `pnpm --filter @ssa/<name> typecheck` |
| Run vitest in watch mode | `pnpm --filter @ssa/<name> test -- --watch` |
| Inspect BullMQ queues | `redis-cli -p 6379 KEYS 'ssa:*'` |
| Generate a new encryption key | `openssl rand -base64 32` |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| API crashes at boot with `Invalid environment configuration` | Zod env validation failed | Read the listed missing/invalid keys; most often `SECRET_ENCRYPTION_KEYS` is the placeholder value |
| `prisma migrate dev` fails with "shadow database" error | Init script didn't run | `pnpm infra:down -v` then `pnpm infra:up` to re-init Postgres |
| Workers boot but jobs stay `queued` | Workers process exited or Redis unreachable | Check Terminal 2; `docker ps` for `ssa-redis` |
| Admin-web `401 missing_shop_session` | localStorage session not set or domain mismatch | Open devtools → `localStorage.setItem("ssa.shop.session", JSON.stringify({shopId: "dev-store.myshopify.com"}))` and reload |
| Search returns empty array | Mock connector not registered | `pnpm --filter @ssa/db db:seed` and verify the workers boot log includes `suppliers: ["mock"]` |
| `pnpm install` fails on a connector package | New connector workspace dep not yet declared | See `.claude/skill/add-supplier.md` step "Add deps to api + workers" |

## Adding real credentials

Local dev keeps running fine without any of these. Add them only when you need to test against a real upstream. See `.claude/skill/dev-mode-toggle.md` for how the flip works.

## Resetting

```bash
pnpm infra:down -v               # destroys Postgres + Redis volumes
pnpm clean                       # removes node_modules, dist, .turbo
pnpm install
pnpm infra:up
pnpm --filter @ssa/db prisma:migrate:dev --name init
pnpm --filter @ssa/db db:seed
```
