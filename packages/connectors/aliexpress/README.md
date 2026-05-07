# @ssa/connector-aliexpress

AliExpress connector. Phase 5 stub: credentials schema + rate-limit shape +
`not_implemented` connector. Real client lands when wired up alongside the
other supplier implementations.

## Auth

AliExpress Open Platform (Dropshipping API) uses an `appKey` + `appSecret` +
HMAC-SHA256 (or MD5) request signing. Per-merchant calls also require an
`accessToken` obtained through the OAuth-like authorization flow.

Credentials shape:

- `apiBaseUrl` — defaults to `https://api-sg.aliexpress.com/sync` (the global
  endpoint; cn-region uses `https://api.taobao.com/router/rest`).
- `appKey` — provided when you create an Open Platform app.
- `appSecret` — used to sign each request.
- `accessToken` — per-merchant OAuth token; required for Dropshipping APIs
  that act on a specific seller account.

## Rate limit shape

Open Platform documents per-app QPS limits that vary by API tier; common
defaults are 5 req/s with daily quota windows. We size the connector's bucket
at capacity 20, refill 5/s — adjust per the real account's tier once it's
authorised.

## Endpoints we will hit (when implemented)

- `aliexpress.affiliate.product.query` — keyword search.
- `aliexpress.ds.product.get` — product detail (Dropshipping API).
- `aliexpress.ds.recommend.feed.get` — featured feeds (optional).
- `aliexpress.solution.order.list.get` / `aliexpress.ds.order.create` — order
  placement.
- `aliexpress.logistics.order.detail.get` — tracking.
