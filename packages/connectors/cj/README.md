# @ssa/connector-cj

CJ Dropshipping connector. **Phase 2 ships the credentials schema and a stub
implementation that throws `not_implemented` on every call.** The real client,
mapper, and contract tests are filled in during Phase 3+.

- Auth: email + API key (CJ's `getAccessToken` flow).
- Rate limit shape: ~1 req/s per account; bucket capacity 5.
- Default base URL: `https://developers.cjdropshipping.com/api2.0/v1`.
