---
name: add-supplier
description: Scaffold a new supplier connector package end-to-end (enum, package, env vars, registry wiring). Use when the user says "add <name> as a supplier" or "support <new dropshipping platform>".
---

# Skill: Add Supplier

Adds a new supplier (e.g. `tinydeer`, `bigbuy`) following the pattern established by `cj`, `spocket`, `autods`, `zendrop`, `aliexpress`. Produces stubs that throw `not_implemented` from API methods — implementing the real client is a separate step (see `implement-supplier.md`).

## Inputs you need

- **Slug** — lowercase, identifier-safe, used as `SupplierCode` value (e.g. `aliexpress`).
- **Display name** — for docs and UI labels (e.g. `AliExpress`).
- **Auth shape** — apiKey | clientId+clientSecret | email+apiKey | appKey+appSecret(+accessToken) | other.
- **Default API base URL** — from the platform's documentation.
- **Rate limit** — documented QPS or sane default (e.g. 5 req/s, bucket capacity 20).

## Files to touch

| Where | Change |
|---|---|
| `packages/db/prisma/schema.prisma` | Add slug to `enum SupplierCode { … }` |
| `packages/domain/src/supplier.ts` | Add slug to the Zod `SupplierCode` enum |
| `packages/config/src/env.ts` | Add `SUPPLIER_<SLUG>_*` Zod fields and a key in `SupplierEnv()` |
| `packages/config/src/feature-flags.ts` | Add `Supplier<Name>: "supplier.<slug>"` to `FeatureFlags` |
| `apps/api/src/services/connector-registry.ts` | Import + register conditionally on `enabled` + creds parse |
| `apps/workers/src/services/connector-registry.ts` | Same (kept in sync deliberately) |
| `apps/api/package.json`, `apps/workers/package.json` | Add `@ssa/connector-<slug>: workspace:*` |
| `apps/admin-web/src/pages/InventoryAlerts.tsx` | Add slug to `SUPPLIERS` |
| `.env.example` | Add the `SUPPLIER_<SLUG>_*` block with the default base URL |
| `README.md`, `docs/architecture.md`, `docs/adapters.md`, `docs/product-spec.md` | Mention in supplier listings |

## New package layout

```
packages/connectors/<slug>/
  package.json                      # @ssa/connector-<slug>, deps on @ssa/connectors-core + @ssa/domain + zod
  tsconfig.json                     # extends ../../../tsconfig.base.json, references core + domain
  README.md                         # auth + rate-limit shape + endpoints we'll hit
  src/
    credentials.ts                  # Zod schema with apiBaseUrl default
    connector.ts                    # implements SupplierConnector, RateLimiter sized per docs, throws not_implemented
    index.ts                        # re-exports both
```

Copy `packages/connectors/aliexpress/` as the reference — it has the most surface (apiKey + appSecret + accessToken pattern). Copy `packages/connectors/zendrop/` for the simpler apiKey-only pattern.

## After scaffolding

```bash
pnpm install                                                 # registers the workspace package
pnpm --filter @ssa/db prisma:generate
pnpm --filter @ssa/db prisma:migrate:dev --name add_<slug>   # ALTER TYPE … ADD VALUE '<slug>'
pnpm --filter @ssa/connector-<slug> typecheck
```

Boot the API + workers; the boot log's `suppliers: [...]` should NOT include the new slug yet (because env defaults to `enabled=false`). Set `SUPPLIER_<SLUG>_ENABLED=true` plus credentials in `.env` and restart — it should appear and the `/api/suppliers/search` route should attempt to call its `searchProducts`, which will throw the stub error.

## Testing

Add a connector-fixtures test only if a deterministic mock is desired. Otherwise the contract test runs once `implement-supplier.md` produces real behaviour.

## Common mistakes

- **Forgetting to migrate the Prisma enum.** The `SupplierCode` Postgres enum needs an `ALTER TYPE … ADD VALUE` migration. `prisma migrate dev` handles this if you've added the value to the schema first.
- **Adding the workspace dep only to one app.** Both `apps/api` and `apps/workers` register connectors; both need the dep.
- **Using a snake-case or hyphenated slug.** SupplierCode is used as a Prisma enum value — keep it `[a-z0-9_]+`, all-lowercase, no hyphens.
