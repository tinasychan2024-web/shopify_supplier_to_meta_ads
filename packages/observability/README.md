# @ssa/observability

Structured logging, correlation IDs, audit-log writer interface, OTel/Sentry
hooks. Pino is the logger; everything else is a thin wrapper.

- `createLogger(name, opts)` — configures a Pino logger using env defaults.
- `withCorrelation(logger, correlationId)` — child logger with correlation tag.
- `AuditLogWriter` — interface implemented by `@ssa/db` in Phase 3.
- `tracing.ts` — OpenTelemetry initialization is a placeholder for now;
  apps call `initTracing()` at boot once enabled.
