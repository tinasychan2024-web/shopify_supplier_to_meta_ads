# @ssa/queue

Queue abstraction. BullMQ adapter for MVP; the interface is shaped so we can
swap to RabbitMQ without changing producers or consumers.

- `JobQueue` — generic `enqueue(name, payload, opts)` / `consume(name, handler)`.
- `IdempotencyStore` — interface backed by Redis; consumers `seen(key)` before
  doing work to avoid double-processing across retries.
- Dead-letter routing is a queue-level concern: jobs past `attempts` land in
  the `dead-letter.replay` queue with the original payload preserved.
