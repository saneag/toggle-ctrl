import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from "@nestjs/common";

import type { Request, Response } from "express";

import { clientIp } from "../usage/client-ip.util.js";
import { AuthRateLimitService } from "./auth-rate-limit.service.js";

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  constructor(private readonly limits: AuthRateLimitService) {}

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const body: unknown = request.body;
    const email =
      body && typeof body === "object" && "email" in body && typeof body.email === "string"
        ? body.email.trim().toLowerCase().slice(0, 254)
        : undefined;
    const result = this.limits.take(clientIp(request, this.limits.trustProxy), email);
    if (result.allowed) return true;

    http.getResponse<Response>().setHeader("Retry-After", String(result.retryAfterSeconds));
    throw new HttpException(
      "Too many attempts. Please wait a few minutes and try again.",
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
