# @ssa/connector-autods

AutoDS connector. Phase 2 stub: credentials schema + `not_implemented` connector.

- Auth: OAuth2 client credentials (`clientId` + `clientSecret`).
- Rate limit shape: ~5 req/s; bucket capacity 20.
- Default base URL: `https://api.autods.com`.
