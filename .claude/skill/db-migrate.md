---
name: db-migrate
description: Safely change the Prisma schema and generate migrations. Use when the user wants to add a model, field, enum value, index, or rename a column.
---

# Skill: DB Migrate

Workflow for changing `packages/db/prisma/schema.prisma`. Postgres + Prisma; the shadow database is created on first `infra:up` via `infra/docker/postgres/init/01-shadow-db.sql`.

## Steps

1. **Edit the schema.** `packages/db/prisma/schema.prisma`.
2. **Generate the client** so app/worker types update:
   ```bash
   pnpm --filter @ssa/db prisma:generate
   ```
3. **Create a named migration** — always name it descriptively:
   ```bash
   pnpm --filter @ssa/db prisma:migrate:dev --name <kebab_case_name>
   ```
   Prisma diffs schema → DB, writes a SQL file under `packages/db/prisma/migrations/<timestamp>_<name>/`, applies it to dev DB.
4. **Re-typecheck the workspace** to catch downstream call sites the schema change broke:
   ```bash
   pnpm typecheck
   ```
5. If you added repository helpers, **run the relevant tests:**
   ```bash
   pnpm test
   ```

## Safe vs unsafe changes

| Change | Safe to ship | Notes |
|---|---|---|
| Add nullable column | ✅ | No backfill needed |
| Add NOT NULL column WITH default | ✅ | Prisma fills existing rows |
| Add NOT NULL column WITHOUT default | ⚠ | Backfill or split into two migrations |
| Add enum value | ✅ | `ALTER TYPE … ADD VALUE` is non-blocking |
| **Remove enum value** | ❌ | Postgres doesn't support — workaround: rename enum, recreate, migrate data |
| Drop column | ⚠ | Two-phase: stop writing first, drop in next release |
| Rename column | ❌ direct | Three-phase: add new, dual-write + read fallback, drop old |
| Add index | ✅ in dev / ⚠ in prod | Use `CREATE INDEX CONCURRENTLY` in prod (hand-edit migration) |
| Add `@@unique` constraint | ⚠ | Fails the migration if existing rows violate it; dedupe first |

## Tenancy invariant

EVERY non-singleton model must have `shopId String` and (almost always) an index that starts with `shopId`. Examples:

```prisma
@@index([shopId, status])
@@index([shopId, createdAt])
```

Repository functions in `packages/db/src/repositories.ts` take `shopId` as the first argument. New helpers must follow the same shape — accidental cross-tenant reads should be impossible by signature.

## Json columns

Prefer specific Prisma types over `Json` for any field that's queried by shape. Acceptable `Json` use:

- `rawPayload` (vendor-specific, read-only audit data)
- `details` on `AuditLog` and snapshots
- `request`, `response`, `eventPayload` on attempt/event logs

When writing to a `Json` column, use `Prisma.JsonNull` (not JS `null`) to set SQL NULL. Cast inputs as `Prisma.InputJsonValue` to satisfy the Prisma client's narrowed type.

## Decimal / money

Money is `bigint` (minor units) + a separate `currency` enum column. Don't use `Decimal` — it adds runtime weight and our domain layer is bigint-native.

## Production deploy

```bash
pnpm --filter @ssa/db prisma:migrate:deploy   # applies pending migrations, no schema diff
```

CI should run this against staging before any cutover; it's idempotent.
