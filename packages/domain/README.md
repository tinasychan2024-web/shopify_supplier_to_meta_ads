# @ssa/domain

Pure domain types, Zod schemas, event names, and business-rule functions.

**Rules**

- No I/O. No framework imports. No Prisma. No vendor SDKs.
- Single source of truth for entity shapes; everything else (db, api, workers,
  connectors) imports from here.
- Money is always `Money { amount: bigint, currency: ISO4217 }` — never a
  number. USD is the MVP default but the type is currency-agnostic.
- Event and job-type constants live in `events.ts` / `jobs.ts` and must be the
  single naming source for queue names too.

**Structure**

```
src/
  ids.ts             # branded ID types
  money.ts           # Money type + helpers
  result.ts          # Result<T, E> for explicit error returns
  shop.ts            # Merchant, Shop
  oauth.ts           # OAuthToken
  supplier.ts        # SupplierConnection, SupplierProduct, InventorySnapshot, codes
  product.ts         # ShopifyProduct, ProductMapping
  pricing-rule.ts    # PricingRule + evaluator
  publish.ts         # PublishJob, PublishTarget, PublishResult, PublishAttempt
  ad.ts              # AdTemplate, AdCreativeDraft, AdJob, AdResult, AdAttempt
  inventory.ts       # InventoryAlert
  audit.ts           # AuditLog
  approval.ts        # ApprovalRequest
  events.ts          # event-name constants
  jobs.ts            # job-name constants + payload schemas
  connector-contract.ts # SupplierConnector interface
  index.ts
```
