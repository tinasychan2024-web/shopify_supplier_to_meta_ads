# @ssa/api

Fastify HTTP API and webhook receivers.

## Run

```bash
pnpm dev      # tsx watch
pnpm build && pnpm start
```

Config is loaded from `.env` via `@ssa/config`.

## Routes

- `GET  /health`                      — liveness
- `GET  /ready`                       — readiness (checks DB + Redis)
- `GET  /api/session`                 — embedded-app session probe (Phase 3)
- `GET  /auth/shopify/install`        — kicks off install (Phase 3)
- `GET  /auth/shopify/callback`       — OAuth callback (Phase 3)
- `GET  /auth/meta/connect`           — Meta OAuth start (Phase 3)
- `GET  /auth/meta/callback`          — Meta OAuth callback (Phase 3)
- `POST /api/suppliers/search`
- `GET  /api/suppliers/products/:supplierCode/:productId`
- `POST /api/imports/shopify`
- `GET  /api/imports/:id`
- `POST /api/publish/facebook`
- `POST /api/publish/instagram`
- `GET  /api/publish/results`
- `GET  /api/publish/results/:id`
- `POST /api/ads/meta/templates`
- `GET  /api/ads/meta/templates`
- `GET  /api/ads/meta/templates/:id`
- `PUT  /api/ads/meta/templates/:id`
- `DELETE /api/ads/meta/templates/:id`
- `POST /api/ads/meta/create`
- `GET  /api/jobs/recent`
- `GET  /api/jobs/:jobType/:jobId`
- `POST /api/jobs/:jobType/:jobId/retry`
- `POST /api/inventory/sync`
- `GET  /api/inventory/alerts`
- `GET  /api/audit-logs`
- `GET  /api/settings`
- `PUT  /api/settings`
- `GET  /api/settings/connections/health`
- `POST /api/settings/connections/validate`

## Webhooks

- `POST /webhooks/shopify/products`
- `POST /webhooks/shopify/orders`
- `POST /webhooks/shopify/app/uninstalled`
- `POST /webhooks/meta/status`

All webhook routes use a raw-body parser, verify HMAC before any DB read, and
immediately enqueue `shopify.webhook.process` rather than doing work inline.
