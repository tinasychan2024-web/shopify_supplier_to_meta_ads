# @ssa/meta-graph

Base Meta Graph API client. Used by `meta-publish-facebook`,
`meta-publish-instagram`, and `meta-ads`.

- Versioned URL builder (default `v21.0`).
- Typed request helper (`graphRequest<T>`) with structured error normalization.
- OAuth helpers (install URL, code exchange, token introspection).

Phase 2 ships URL/auth helpers; live request execution is wired in Phase 4.
