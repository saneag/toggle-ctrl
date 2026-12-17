import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";

import type { Request, Response } from "express";

import { AuthRateLimitGuard } from "./auth-rate-limit.guard.js";
import { AuthService } from "./auth.service.js";
import { DataExportService } from "./data-export.service.js";
import {
  assertAllowedOrigin,
  clearSessionCookie,
  readBody,
  readSessionCookie,
  setSessionCookie,
} from "./http.util.js";
import { SessionService } from "./session.service.js";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly dataExport: DataExportService,
  ) {}

  @Post("signup")
  @UseGuards(AuthRateLimitGuard)
  async signUp(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    assertAllowedOrigin(request);
    const input = readBody(body);
    const session = await this.auth.signUp(
      input,
      typeof input.invitationToken === "string" ? input.invitationToken : undefined,
    );
    setSessionCookie(response, session.cookie, session.expiresAt);
    return { user: session.user, csrfToken: session.csrfToken };
  }

  @Post("login")
  @UseGuards(AuthRateLimitGuard)
  async login(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    assertAllowedOrigin(request);
    const session = await this.auth.login(readBody(body));
    setSessionCookie(response, session.cookie, session.expiresAt);
    return { user: session.user, csrfToken: session.csrfToken };
  }

  @Post("accept-terms")
  async acceptTerms(@Req() request: Request, @Headers("x-csrf-token") csrf: string) {
    assertAllowedOrigin(request);
    const user = await this.current(request);
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.auth.acceptTerms(user.id);
  }

  @Post("export")
  async exportData(@Req() request: Request, @Headers("x-csrf-token") csrf: string) {
    assertAllowedOrigin(request);
    const user = await this.current(request);
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.dataExport.exportUserData(user.id);
  }

  @Patch("profile")
  async updateProfile(
    @Body() body: unknown,
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
  ) {
    assertAllowedOrigin(request);
    const user = await this.current(request);
    await this.sessions.validateCsrf(user.sessionId, csrf);
    const input = readBody(body);
    return this.auth.updateProfile(user.id, input.name);
  }

  @Patch("password")
  async changePassword(
    @Body() body: unknown,
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
  ) {
    assertAllowedOrigin(request);
    const user = await this.current(request);
    await this.sessions.validateCsrf(user.sessionId, csrf);
    const input = readBody(body);
    await this.auth.changePassword(
      user.id,
      user.sessionId,
      input.currentPassword,
      input.newPassword,
    );
    return { success: true };
  }

  @Post("logout")
  async logout(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const user = await this.current(request);
    await this.sessions.validateCsrf(user.sessionId, csrf);
    await this.sessions.delete(user.sessionId);
    clearSessionCookie(response);
    return { success: true };
  }

  @Post("deactivate")
  async deactivate(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    assertAllowedOrigin(request);
    const user = await this.current(request);
    await this.sessions.validateCsrf(user.sessionId, csrf);
    await this.auth.deactivate(user.id);
    clearSessionCookie(response);
    return { success: true };
  }

  @Post("delete-account")
  async deleteAccount(
    @Body() body: unknown,
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    assertAllowedOrigin(request);
    const user = await this.current(request);
    await this.sessions.validateCsrf(user.sessionId, csrf);
    const input = readBody(body);
    await this.auth.deleteAccount(user.id, input.email, input.currentPassword);
    clearSessionCookie(response);
    return { success: true };
  }

  @Get("me")
  async me(@Req() request: Request) {
    const user = await this.current(request);
    return this.sessions.userView(user.id);
  }

  @Get("session")
  async session(@Req() request: Request) {
    const token = readSessionCookie(request);
    if (!token) return { user: null };
    try {
      const user = await this.sessions.authenticate(token);
      return { user: await this.sessions.userView(user.id) };
    } catch (error) {
      if (error instanceof UnauthorizedException) return { user: null };
      throw error;
    }
  }

  @Get("csrf")
  async csrf(@Req() request: Request) {
    assertAllowedOrigin(request);
    const user = await this.current(request);
    return { csrfToken: await this.sessions.rotateCsrf(user.sessionId) };
  }

  @Post("forgot-password")
  @UseGuards(AuthRateLimitGuard)
  @HttpCode(202)
  async forgotPassword(@Body() body: unknown, @Req() request: Request) {
    assertAllowedOrigin(request);
    await this.auth.requestPasswordReset(readBody(body).email);
    return { success: true };
  }

  @Post("verify-email")
  @UseGuards(AuthRateLimitGuard)
  @HttpCode(200)
  async verifyEmail(@Body() body: unknown, @Req() request: Request) {
    assertAllowedOrigin(request);
    await this.auth.verifyEmail(readBody(body).token);
    return { success: true };
  }

  @Post("verify-email/resend")
  @HttpCode(202)
  async resendVerificationEmail(@Req() request: Request, @Headers("x-csrf-token") csrf: string) {
    assertAllowedOrigin(request);
    const user = await this.current(request);
    await this.sessions.validateCsrf(user.sessionId, csrf);
    await this.auth.resendVerificationEmail(user.id);
    return { success: true };
  }

  @Post("set-password")
  @UseGuards(AuthRateLimitGuard)
  async setPassword(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    assertAllowedOrigin(request);
    const input = readBody(body);
    if (typeof input.token !== "string" || !input.token.trim() || input.token.length > 256) {
      throw new BadRequestException("A valid setup token is required");
    }
    const session = await this.auth.setPassword(input.token, input.password);
    setSessionCookie(response, session.cookie, session.expiresAt);
    return { user: session.user, csrfToken: session.csrfToken };
  }

  private current(request: Request) {
    return this.sessions.authenticate(readSessionCookie(request));
  }
}
