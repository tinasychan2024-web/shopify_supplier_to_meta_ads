---
name: dev-mode-toggle
description: Diagnose which adapters are in dev-mode vs live, and explain how to flip a single adapter to live without touching the others. Use when the user says "why are publish IDs synthetic?", "how do I make Shopify real?", or "what's still in dev mode?".
---

# Skill: Dev-Mode Toggle

The app uses dev-mode fallbacks at every external boundary so the full UI flow runs without app-review-gated tokens. Each adapter independently flips to "live" when the right env var(s) are set — no global flag.

## How to check what mode each is in

Look at the workers boot log:

```
{"suppliers":["mock"],"fbMode":"dev","igMode":"dev","adsMode":"dev","msg":"workers ready"}
```

| Field | Meaning |
|---|---|
| `suppliers` | which supplier connectors registered (mock + any with `_ENABLED=true` and parsing creds) |
| `fbMode` | `live` if `META_PAGE_ACCESS_TOKEN` is set, else `dev` |
| `igMode` | `live` if `META_USER_ACCESS_TOKEN` is set, else `dev` |
| `adsMode` | `live` if `META_ADS_ACCESS_TOKEN` is set, else `dev` |

Shopify import is independent and currently always uses `MockShopifyImportAdapter` (the live `GraphQLShopifyImportAdapter` is scaffolded but not implemented).

## Flip one adapter at a time

| To flip… | Set in `.env` | Then |
|---|---|---|
| Facebook publish → live | `META_PAGE_ID`, `META_PAGE_ACCESS_TOKEN` | restart workers |
| Instagram publish → live | `META_IG_USER_ID`, `META_USER_ACCESS_TOKEN`, `PUBLIC_MEDIA_BASE_URL` | restart workers |
| Marketing API ads → live | `META_AD_ACCOUNT_ID`, `META_ADS_ACCESS_TOKEN` | restart workers |
| Supplier → live | `SUPPLIER_<SLUG>_ENABLED=true` + creds | restart api + workers (note: connector must also be implemented — see `implement-supplier`) |

## Architectural pattern

Every external-boundary package exports a `build*` factory:

```ts
// packages/meta/publish-facebook/src/service.ts
export const buildFacebookPublisher = (client: MetaGraphClient | null): FacebookPublisher =>
  client ? new GraphFacebookPublisher(client) : new DevModeFacebookPublisher();
```

Both implementations satisfy the same interface, so callers (`apps/workers/src/services/publish-runner.ts`) don't branch on mode. The "synthetic ID" behaviour lives in the dev-mode class:

```ts
externalPostId: `${request.pageId}_DEV-${Date.now()}`
```

When you grep the database after a smoke test, dev-mode results are obvious: external IDs starting with `DEV-` (ads), `${pageId}_DEV-` (FB), `IG-DEV-` (IG), `MOCK-` (Shopify GIDs).

## Why not just one global `DEV_MODE=true` flag?

So you can mix and match — e.g. a staging deploy with real Shopify but dev-mode Meta until App Review approves the publish scopes. Each integration's readiness is independent of the others.

## Common confusion

- **"Why are FB posts working but the post URL is fake?"** Dev mode. Set `META_PAGE_ACCESS_TOKEN`.
- **"Why is the Shopify product not showing in my store?"** Phase 3's import is mock-only — it persists `ShopifyProduct` rows in our DB but doesn't call Shopify's `productCreate`. Implementing `GraphQLShopifyImportAdapter` is the unblocker.
- **"Why does the connection-health page show Meta as warning when I added META_PAGE_ACCESS_TOKEN?"** Health checks distinguish `publishCapable` (FB/IG) from `adsCapable` (Marketing API). Both must be true for `healthy`.
