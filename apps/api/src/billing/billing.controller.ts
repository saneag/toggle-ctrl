import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
} from "@nestjs/common";

import type { Request, Response } from "express";

import { assertAllowedOrigin, readBody, readId, readSessionCookie } from "../auth/http.util.js";
import { SessionService } from "../auth/session.service.js";
import type { BillingInterval } from "../generated/prisma/enums.js";
import { BillingService } from "./billing.service.js";

const intervals: Record<string, BillingInterval> = { month: "MONTH", year: "YEAR" };

function readInterval(value: unknown): BillingInterval {
  const interval = typeof value === "string" ? intervals[value] : undefined;
  if (!interval) throw new BadRequestException("interval must be month or year");
  return interval;
}

@Controller("billing")
export class BillingController {
  constructor(
    private readonly billing: BillingService,
    private readonly sessions: SessionService,
  ) {}

  @Get("subscription")
  async subscription(@Req() request: Request) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    return this.billing.getSubscription(user.id);
  }

  @Post("checkout")
  @HttpCode(200)
  async checkout(
    @Body() body: unknown,
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
  ) {
    assertAllowedOrigin(request);
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.billing.createCheckout(user.id, readInterval(readBody(body).interval));
  }

  @Post("portal")
  @HttpCode(200)
  async portal(@Req() request: Request, @Headers("x-csrf-token") csrf: string) {
    assertAllowedOrigin(request);
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.billing.createPortal(user.id);
  }

  // No session and no CSRF: the provider signature is the authentication.
  @Post("webhooks/:provider")
  @HttpCode(200)
  async webhook(
    @Param("provider") provider: string,
    @Req() request: Request & { rawBody?: Buffer },
  ) {
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(request.headers)) {
      if (typeof value === "string") headers[name] = value;
    }
    return this.billing.handleWebhook(provider, request.rawBody, headers);
  }

  @Get("fake/checkout")
  async fakeCheckout(
    @Req() request: Request,
    @Res() response: Response,
    @Query("userId") userId: string,
    @Query("interval") interval: string,
    @Query("successUrl") successUrl: string,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    if (readId(userId, "userId") !== user.id) {
      throw new ForbiddenException("This checkout belongs to another account");
    }
    const url = await this.billing.completeFakeCheckout(
      user.id,
      readInterval(String(interval).toLowerCase()),
      String(successUrl),
    );
    response.redirect(url);
  }
}
