// Explicit Result type for service boundaries that should not throw.
// Use exceptions only for programmer errors / unrecoverable conditions.

export type Result<T, E = DomainError> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

export interface DomainError {
  readonly code: string;
  readonly message: string;
  readonly cause?: unknown;
}

export const domainError = (code: string, message: string, cause?: unknown): DomainError => ({
  code,
  message,
  ...(cause === undefined ? {} : { cause }),
});
