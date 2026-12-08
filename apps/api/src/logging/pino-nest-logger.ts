import type { LoggerService } from "@nestjs/common";

import { logger } from "./logger.js";

// Sends Nest's own log calls through pino so every log line is JSON.
export class PinoNestLogger implements LoggerService {
  log(message: unknown, context?: string) {
    logger.info({ context }, String(message));
  }

  error(message: unknown, ...optional: unknown[]) {
    logger.error({ context: lastString(optional) }, String(message));
  }

  warn(message: unknown, context?: string) {
    logger.warn({ context }, String(message));
  }

  debug(message: unknown, context?: string) {
    logger.debug({ context }, String(message));
  }

  verbose(message: unknown, context?: string) {
    logger.trace({ context }, String(message));
  }
}

function lastString(values: unknown[]): string | undefined {
  const last = values[values.length - 1];
  return typeof last === "string" ? last : undefined;
}
