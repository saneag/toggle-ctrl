import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";

import type { Request, Response } from "express";

import { PrismaService } from "../prisma/prisma.service.js";
import { clientIp } from "../usage/client-ip.util.js";
import { QuotaService } from "../usage/quota.service.js";
import { RateLimitService } from "../usage/rate-limit.service.js";
import { assertSdkKey } from "./feature-toggle-sdk-key.util.js";
import { readId } from "./http.util.js";

// Deprecated routes get the same IP blocking, per-key rate limit, and quota as /api/sdk/v1.
@Injectable()
export class LegacySdkLimitGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly limits: RateLimitService,
    private readonly quota: QuotaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const ip = clientIp(request, this.limits.trustProxy);
    const organizationId = readId(request.params.organizationId, "ID");

    const blocked = this.limits.isBlockedByFailedAuth(ip);
    if (!blocked.allowed) throw tooManyRequests(response, blocked.retryAfterSeconds);

    const header = request.headers["x-workspace-sdk-key"];
    try {
      await assertSdkKey(this.prisma, organizationId, typeof header === "string" ? header : "");
    } catch (error) {
      if (error instanceof UnauthorizedException) this.limits.recordFailedAuth(ip);
      throw error;
    }

    const limit = this.limits.takeForKey(`legacy:${organizationId}`, ip);
    if (!limit.allowed) throw tooManyRequests(response, limit.retryAfterSeconds);
    const quota = await this.quota.check(organizationId);
    if (quota.blocked) throw tooManyRequests(response, quota.retryAfterSeconds);
    response.once("finish", () => {
      if (response.statusCode < 400) this.quota.onCounted(organizationId);
    });
    return true;
  }
}

function tooManyRequests(response: Response, retryAfterSeconds: number): HttpException {
  response.setHeader("Retry-After", String(retryAfterSeconds));
  return new HttpException("Too many requests. Slow down.", HttpStatus.TOO_MANY_REQUESTS);
}
