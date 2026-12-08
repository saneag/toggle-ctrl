import { Logger } from "@nestjs/common";

import type { NextFunction, Request, Response } from "express";

import { sdkErrorBody } from "./sdk-error.js";
import type { SdkRequest } from "./types/sdk.types.js";

const logger = new Logger("SdkApi");
const maxBodyBytes = 16 * 1024;
const routeMethods: Record<string, string> = {
  "/api/sdk/v1/flags": "POST",
  "/api/sdk/v1/rules": "GET",
  "/api/sdk/v1/health": "GET",
};

// Mounted on /api/sdk before the dashboard CORS config, so these routes never see its allowlist.
export function sdkHttpMiddleware(request: Request, response: Response, next: NextFunction): void {
  const startedAt = Date.now();
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Expose-Headers", "ETag, Retry-After");

  if (request.method === "OPTIONS") {
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    response.setHeader(
      "Access-Control-Allow-Headers",
      "Authorization, Content-Type, If-None-Match",
    );
    response.setHeader("Access-Control-Max-Age", "86400");
    response.status(204).end();
    return;
  }

  const path = request.originalUrl.split("?")[0]!.replace(/\/$/, "");
  const allowed = routeMethods[path];
  if (request.method !== "GET" && request.method !== "POST") {
    reject(response, 405, "METHOD_NOT_ALLOWED", "This method is not supported.");
    return;
  }
  if (allowed && allowed !== request.method) {
    response.setHeader("Allow", allowed);
    reject(response, 405, "METHOD_NOT_ALLOWED", "This method is not supported for this route.");
    return;
  }
  if (Number(request.headers["content-length"] ?? 0) > maxBodyBytes) {
    reject(response, 400, "INVALID_REQUEST", "The request body must be at most 16 KB.");
    return;
  }

  response.on("finish", () => {
    const key = (request as SdkRequest).sdkKey;
    logger.log(
      `${request.method} ${path} ${response.statusCode} ${Date.now() - startedAt}ms ` +
        `keyId=${key?.keyId ?? "none"} environment=${key?.environmentId ?? "none"}`,
    );
  });
  next();
}

function reject(
  response: Response,
  status: number,
  code: "METHOD_NOT_ALLOWED" | "INVALID_REQUEST",
  message: string,
) {
  response.status(status).json(sdkErrorBody(code, message));
}
