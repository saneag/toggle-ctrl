import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";

import type { Response } from "express";

import { OriginNotAllowedException, SdkKeyAuthService } from "../auth/sdk-key-auth.service.js";
import type { AuthenticatedSdkKey } from "../auth/types/sdk-key.types.js";
import { clientIp } from "../usage/client-ip.util.js";
import { QuotaService } from "../usage/quota.service.js";
import { RateLimitService } from "../usage/rate-limit.service.js";
import { UsageService } from "../usage/usage.service.js";
import { SdkError } from "./sdk-error.js";
import type { SdkRequest } from "./types/sdk.types.js";

const bearerPattern = /^Bearer (\S+)$/;

@Injectable()
export class SdkAuthGuard implements CanActivate {
  constructor(
    private readonly keys: SdkKeyAuthService,
    private readonly limits: RateLimitService,
    private readonly usage: UsageService,
    private readonly quota: QuotaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<SdkRequest>();
    const response = http.getResponse<Response>();
    const header = request.headers.authorization;
    if (!header) throw new SdkError(401, "MISSING_KEY", "An SDK key is required.");

    const ip = clientIp(request, this.limits.trustProxy);
    const blocked = this.limits.isBlockedByFailedAuth(ip);
    if (!blocked.allowed) throw rateLimited(blocked.retryAfterSeconds);

    const key = bearerPattern.exec(header)?.[1];
    if (!key) {
      this.limits.recordFailedAuth(ip);
      throw invalidKey();
    }

    try {
      request.sdkKey = await this.keys.authenticate({
        key,
        origin: request.headers.origin,
        allowedTypes: ["CLIENT", "SERVER"],
      });
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        this.limits.recordFailedAuth(ip);
        throw invalidKey();
      }
      if (error instanceof ForbiddenException) {
        if (error instanceof OriginNotAllowedException) this.usage.record(error.key, "rejected");
        throw new SdkError(403, "ORIGIN_NOT_ALLOWED", "This origin is not allowed for this key.");
      }
      throw error;
    }

    const sdkKey = request.sdkKey;
    response.once("finish", () => this.recordOutcome(sdkKey, response.statusCode));

    const limit = this.limits.takeForKey(sdkKey.keyId, ip);
    if (!limit.allowed) throw rateLimited(limit.retryAfterSeconds);
    const quota = await this.quota.check(sdkKey.organizationId);
    if (quota.blocked) {
      throw new SdkError(
        429,
        "QUOTA_EXCEEDED",
        "The monthly request quota of this workspace is used up.",
        quota.retryAfterSeconds,
      );
    }
    return true;
  }

  private recordOutcome(key: AuthenticatedSdkKey, status: number): void {
    if (status === 429) this.usage.record(key, "rateLimited");
    else if (status === 401 || status === 403) this.usage.record(key, "rejected");
    else {
      this.usage.record(key, "counted");
      this.quota.onCounted(key.organizationId);
    }
  }
}

function invalidKey(): SdkError {
  return new SdkError(401, "INVALID_KEY", "The SDK key is not valid.");
}

function rateLimited(retryAfterSeconds: number): SdkError {
  return new SdkError(429, "RATE_LIMITED", "Too many requests. Slow down.", retryAfterSeconds);
}
