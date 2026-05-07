# @ssa/meta-ads

Meta Marketing API service. Creates campaigns, ad sets, creatives, and ads in
that order, mirroring the Meta object hierarchy.

**Paused-by-default invariant.** Every ad-creation function in this package
forces `status: "PAUSED"` on the campaign, ad set, and ad. Callers cannot opt
out in MVP — even the type system only exposes the paused enum value. Phase 5
will introduce a controlled approval-gated path to flip status to `ACTIVE` via
a separate function.

Phase 2 ships:

- `createPausedAdJobOrchestrator` — creates campaign → ad set → creative → ad
  step skeleton, persists each external id as it succeeds, and surfaces partial
  failure clearly.
- Stubs return `not_implemented` errors; live calls land in Phase 5.
