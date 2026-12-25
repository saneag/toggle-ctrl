import type { NextFunction, Request, Response } from "express";
import { randomUUID } from "node:crypto";

import type { SdkRequest } from "../sdk/types/sdk.types.js";
import { logger } from "./logger.js";

export function requestLoggingMiddleware(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const startedAt = Date.now();
  const requestId = randomUUID();
  const path = request.originalUrl.split("?")[0]!;
  response.setHeader("X-Request-Id", requestId);

  response.on("finish", () => {
    const status = response.statusCode;
    if (status < 400 && (path.startsWith("/api/health/") || path === "/api/version")) {
      return;
    }
    const key = (request as SdkRequest).sdkKey;
    logger.info(
      {
        event: "http_request",
        requestId,
        method: request.method,
        route: request.route?.path,
        status,
        latencyMs: Date.now() - startedAt,
        ...(key && { keyId: key.keyId, environmentId: key.environmentId }),
      },
      "request",
    );
  });
  next();
}
