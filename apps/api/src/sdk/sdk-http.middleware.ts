import type { NextFunction, Request, Response } from "express";

import { sdkErrorBody } from "./sdk-error.js";

const maxBodyBytes = 16 * 1024;
const routeMethods: Record<string, string> = {
  "/api/sdk/v1/flags": "POST",
  "/api/sdk/v1/rules": "GET",
  "/api/sdk/v1/health": "GET",
};

// Mounted on /api/sdk before the dashboard CORS config, so these routes never see its allowlist.
export function sdkHttpMiddleware(request: Request, response: Response, next: NextFunction): void {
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
