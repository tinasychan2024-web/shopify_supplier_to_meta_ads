# Product Spec

The authoritative product handoff lives at the repository root:
[`Shopify Supplier-to-Meta Ads SaaS App - Developer Handoff for Claude Code`](../%20Shopify%20Supplier-to-Meta%20Ads%20SaaS%20App%20-%20Developer%20Handoff%20for%20Claude%20Code).

This file exists so that `CLAUDE.md`'s reading order (`docs/product-spec.md`)
resolves cleanly. Update both if product intent changes.

## MVP boundaries (locked)

- Markets: US only, English content only.
- Suppliers: `mock`, `cj`, `spocket`, `autods`, `zendrop`, `aliexpress` — all
  behind one connector contract, gated per-shop by feature flag, rolled out
  progressively.
- Shopify: classic OAuth install, GraphQL Admin only.
- Meta: Facebook Page posts, Instagram Business posts (container/publish),
  Marketing API for ads (paused by default).
- Currency: `Money { amount: bigint-minor, currency: ISO-4217 }` from day one,
  USD default, no FX in MVP.
- Dead-letter UX: surfaced to merchants and operators from day one.

## Out of scope for v1

- Reels / video automation.
- AI trend prediction.
- Multi-region tax / localization.
- Public self-serve billing.
- Catalog ads (`catalog_management` scope reserved but unused).
