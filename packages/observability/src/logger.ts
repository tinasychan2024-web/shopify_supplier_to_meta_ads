import pino, { type Logger as PinoLogger, type LoggerOptions } from "pino";

export type Logger = PinoLogger;

export interface CreateLoggerOptions {
  name: string;
  level?: LoggerOptions["level"];
  pretty?: boolean;
}

export const createLogger = (opts: CreateLoggerOptions): Logger => {
  const base: LoggerOptions = {
    name: opts.name,
    level: opts.level ?? "info",
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "*.accessToken",
        "*.refreshToken",
        "*.apiKey",
        "*.clientSecret",
        "*.password",
      ],
      censor: "[REDACTED]",
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  };

  if (opts.pretty) {
    return pino({
      ...base,
      transport: {
        target: "pino-pretty",
        options: { colorize: true, translateTime: "SYS:standard" },
      },
    });
  }

  return pino(base);
};
