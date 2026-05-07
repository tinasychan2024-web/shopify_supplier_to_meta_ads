# @ssa/shopify

Shopify integration. **GraphQL Admin API only** for MVP. Classic OAuth install
flow with a clean seam to managed installation later.

Modules:

- `oauth.ts` — install/callback URL builders, state CSRF token helpers,
  token exchange (Phase 3).
- `session.ts` — App Bridge session-token verification (Phase 3).
- `graphql-client.ts` — `createAdminClient(shopDomain, accessToken, apiVersion)`.
- `webhook.ts` — raw-body HMAC verification.
- `import-service.ts` — primitives to create products/variants and attach media.

Phase 2 ships the module surface and HMAC verifier. Real GraphQL writes land in
Phase 3.
