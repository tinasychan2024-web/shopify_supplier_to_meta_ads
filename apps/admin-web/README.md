# @ssa/admin-web

Embedded Shopify admin UI built with React + TypeScript + Polaris, served via
Vite. Talks to `apps/api` only — no direct Shopify or Meta calls from the
browser.

## Run

```bash
pnpm dev      # vite dev server on http://localhost:5173
pnpm build && pnpm preview
```

The Phase 2 shell is **not yet wired to App Bridge auth** (Phase 3) — running
locally is unauthenticated and intended for layout work.

## Pages

- `/`                  — Dashboard
- `/search`            — Supplier Search
- `/products/:code/:id` — Product Review
- `/imports`           — Import Center
- `/publish`           — Publish Center
- `/ads`               — Ads Center
- `/ads/templates`     — Ad Template Manager (Phase 5)
- `/approvals`         — Approval Queue (Phase 5)
- `/inventory`         — Inventory Alerts (Phase 4)
- `/audit`             — Audit Trail
- `/settings`          — Settings
- `/settings/connections` — Connection health (Phase 4)
- `/ops/dlq`           — Dead-letter queue
