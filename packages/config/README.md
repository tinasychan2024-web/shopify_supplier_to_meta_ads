# @ssa/config

Centralized configuration: env validation (Zod), feature flags, secret
encryption helpers.

- `loadEnv()` parses `process.env` into a typed `Env` object. Apps call this
  exactly once at boot. Validation failures crash the process — fail fast.
- `Secrets` exposes `encrypt(plaintext)` / `decrypt(cipher)` over AES-256-GCM
  with a key list from `SECRET_ENCRYPTION_KEYS`. The first key encrypts; older
  keys decrypt during rotation.
- Feature flags are scoped per shop and live in the DB; this package only
  defines the flag *names* and a `FeatureFlagResolver` interface.
