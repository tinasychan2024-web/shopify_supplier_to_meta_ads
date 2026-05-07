import { loadEnv } from "@ssa/config";
import { createDbAuditWriter, getDbClient } from "@ssa/db";
import { createLogger } from "@ssa/observability";
import { createBullMQAdapter } from "@ssa/queue";

import { buildServer } from "./server.js";
import { buildConnectorRegistry } from "./services/connector-registry.js";

// JSON.stringify can't serialize BigInt by default. The domain Money type and
// Prisma BigInt columns surface as bigint values in API responses, so we
// register a global toJSON that emits them as strings (consistent with how
// Prisma's own JSON helpers behave).
(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function () {
  return this.toString();
};

const main = async (): Promise<void> => {
  const env = loadEnv();
  const logger = createLogger({
    name: "ssa-api",
    level: env.LOG_LEVEL,
    pretty: env.PINO_PRETTY,
  });

  const queue = createBullMQAdapter({
    redisUrl: env.REDIS_URL,
    queuePrefix: env.QUEUE_PREFIX,
    defaultAttempts: env.QUEUE_DEFAULT_ATTEMPTS,
    defaultBackoffMs: env.QUEUE_DEFAULT_BACKOFF_MS,
  });

  const db = getDbClient(env.DATABASE_URL);
  const audit = createDbAuditWriter(db);
  const registry = buildConnectorRegistry(env);

  const server = await buildServer({ env, logger, queue, db, registry, audit });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, "shutting down");
    try {
      await server.close();
      await queue.close();
      await db.$disconnect();
    } finally {
      process.exit(0);
    }
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));

  await server.listen({ host: env.API_HOST, port: env.API_PORT });
  logger.info({ port: env.API_PORT, suppliers: registry.list().map((c) => c.supplierCode) }, "api listening");
};

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("fatal:", err);
  process.exit(1);
});
