# @ssa/workers

Background workers consuming jobs from the queue.

## Run

```bash
pnpm dev
pnpm build && pnpm start
```

## Job processors

- `shopify.product.import`        — Phase 3
- `shopify.webhook.process`       — Phase 3
- `meta.publish.facebook`         — Phase 4
- `meta.publish.instagram`        — Phase 4 (container/publish + bounded poll)
- `meta.ad.create`                — Phase 5 (paused-by-default)
- `inventory.sync`                — Phase 4
- `tracking.sync`                 — Phase 4
- `dead-letter.replay`            — operator-triggered replays

Each processor:

1. claims the job's `idempotencyKey` against the Redis idempotency store
2. updates job status to `processing`
3. records a `JobEvent` row at major transitions
4. calls the relevant package
5. persists structured result + audit log
6. marks success/failure/timeout explicitly; never silently exits
