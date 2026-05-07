# @ssa/connectors-core

Shared contract for supplier connectors.

- Re-exports `SupplierConnector` from `@ssa/domain` for convenience.
- `ConnectorRegistry` — runtime lookup by `SupplierCode`.
- `RateLimiter` — token-bucket helper used by connectors that need it.
- `contractTests` — a behavioural test suite every connector must pass.

Phase 2 ships the registry/types only; the contract test runner is implemented
during the connector work in Phase 3.
