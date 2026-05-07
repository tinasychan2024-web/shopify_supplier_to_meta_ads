# @ssa/connector-mock

Deterministic mock supplier connector. Used for local dev and contract tests.
Returns predictable data so the UI and import flow can be developed without
network access.

- Search is keyword-substring against an in-memory product catalogue.
- All products ship to US within 7–14 days.
- All variants stay in stock.

This connector requires no credentials.
