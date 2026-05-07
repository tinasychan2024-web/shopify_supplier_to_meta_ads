import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import sensible from "@fastify/sensible";
import { type Env } from "@ssa/config";
import { type ConnectorRegistry } from "@ssa/connectors-core";
import { type DbClient } from "@ssa/db";
import { type AuditLogWriter, type Logger, newCorrelationId } from "@ssa/observability";
import { type JobQueue } from "@ssa/queue";
import Fastify, { type FastifyInstance } from "fastify";

import { registerHealthRoutes } from "./routes/health.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerSupplierRoutes } from "./routes/suppliers.js";
import { registerImportRoutes } from "./routes/imports.js";
import { registerPublishRoutes } from "./routes/publish.js";
import { registerAdRoutes } from "./routes/ads.js";
import { registerJobRoutes } from "./routes/jobs.js";
import { registerInventoryRoutes } from "./routes/inventory.js";
import { registerAuditRoutes } from "./routes/audit.js";
import { registerSettingsRoutes } from "./routes/settings.js";
import { registerApprovalRoutes } from "./routes/approvals.js";
import { registerEnvironmentRoutes } from "./routes/environment.js";
import { registerShopifyWebhookRoutes } from "./webhooks/shopify.js";
import { registerMetaWebhookRoutes } from "./webhooks/meta.js";

export interface ServerDeps {
  env: Env;
  logger: Logger;
  queue: JobQueue;
  db: DbClient;
  registry: ConnectorRegistry;
  audit: AuditLogWriter;
}

export const buildServer = async (deps: ServerDeps): Promise<FastifyInstance> => {
  const app = Fastify({
    logger: deps.logger,
    genReqId: () => newCorrelationId(),
    disableRequestLogging: false,
    bodyLimit: 5 * 1024 * 1024,
    trustProxy: true,
  });

  // Preserve raw body for HMAC-verifying webhook routes. Routes that opt into
  // raw body declare `config: { rawBody: true }`; the parser stores the buffer.
  app.addContentTypeParser(
    "application/json",
    { parseAs: "buffer" },
    (req, body, done) => {
      try {
        const buf = body as Buffer;
        (req as { rawBody?: Buffer }).rawBody = buf;
        const parsed: unknown = buf.length === 0 ? {} : JSON.parse(buf.toString("utf8"));
        done(null, parsed);
      } catch (err) {
        done(err as Error, undefined);
      }
    },
  );

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: [deps.env.ADMIN_WEB_BASE_URL],
    credentials: true,
  });
  await app.register(sensible);

  app.decorate("deps", deps);

  await registerHealthRoutes(app, deps);
  await registerAuthRoutes(app, deps);
  await registerSupplierRoutes(app, deps);
  await registerImportRoutes(app, deps);
  await registerPublishRoutes(app, deps);
  await registerAdRoutes(app, deps);
  await registerJobRoutes(app, deps);
  await registerInventoryRoutes(app, deps);
  await registerAuditRoutes(app, deps);
  await registerSettingsRoutes(app, deps);
  await registerApprovalRoutes(app, deps);
  await registerEnvironmentRoutes(app, deps);
  await registerShopifyWebhookRoutes(app, deps);
  await registerMetaWebhookRoutes(app, deps);

  app.setErrorHandler((err, req, reply) => {
    req.log.error({ err }, "request failed");
    if (reply.sent) {
      return;
    }
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    reply.code(status).send({
      error: err.name,
      message: err.message,
      correlationId: req.id,
    });
  });

  return app;
};
