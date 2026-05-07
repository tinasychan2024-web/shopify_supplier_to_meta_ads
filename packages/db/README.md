# @ssa/db

Prisma schema, migrations, client wrapper, and tenancy-scoped repositories.

- All non-singleton tables include `shopId`. Repositories take `shopId` as the
  first argument so accidental cross-tenant reads are impossible by shape.
- Money amounts are stored as `BigInt` (minor units) plus a `currency` column.
- Encrypted columns are typed as `String` and only handled by service-layer
  code that owns the `SecretBox`.

## Local commands

```bash
pnpm prisma:generate
pnpm prisma:migrate:dev   # creates and applies a new migration
pnpm db:seed              # populate dev fixtures
pnpm prisma:studio
```
