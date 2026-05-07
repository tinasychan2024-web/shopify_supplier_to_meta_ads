import { randomUUID } from "node:crypto";

import { type Logger } from "./logger.js";

export const newCorrelationId = (): string => randomUUID();

export const withCorrelation = (
  logger: Logger,
  correlationId: string,
  extra?: Record<string, unknown>,
): Logger => logger.child({ correlationId, ...extra });
