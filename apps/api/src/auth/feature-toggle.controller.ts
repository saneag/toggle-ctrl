import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";

import type { Request } from "express";

import { FeatureToggleService } from "./feature-toggle.service.js";
import { readBody, readSessionCookie } from "./http.util.js";
import { IdParamPipe } from "./id-param.pipe.js";
import { LegacySdkLimitGuard } from "./legacy-sdk-limit.guard.js";
import { SessionService } from "./session.service.js";

const legacyRoutesSunset = "Wed, 30 Jun 2027 00:00:00 GMT";

@Controller("organizations/:organizationId/feature-toggles")
export class FeatureToggleController {
  constructor(
    private readonly toggles: FeatureToggleService,
    private readonly sessions: SessionService,
  ) {}

  @Get()
  async list(
    @Req() request: Request,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Query("page") page?: string,
    @Query("environmentId") environmentId?: string,
    @Query("search") search?: string,
    @Query("state") state?: string,
    @Query("targeted") targeted?: string,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    return this.toggles.list(
      user.id,
      organizationId,
      page === undefined ? 1 : Number(page),
      environmentId,
      { search, state, targeted },
    );
  }

  @Get("deleted")
  async listDeleted(
    @Req() request: Request,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Query("environmentId") environmentId?: string,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    return this.toggles.listDeleted(user.id, organizationId, environmentId);
  }

  @Post()
  async create(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Body() body: unknown,
    @Query("environmentId") environmentId?: string,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.toggles.create(user, organizationId, readBody(body), environmentId);
  }

  @Patch(":toggleId")
  async update(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Param("toggleId", IdParamPipe) toggleId: string,
    @Body() body: unknown,
    @Query("environmentId") environmentId?: string,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.toggles.update(user, organizationId, toggleId, readBody(body), environmentId);
  }

  @Patch(":toggleId/environments/:environmentId")
  async updateEnvironmentState(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Param("toggleId", IdParamPipe) toggleId: string,
    @Param("environmentId", IdParamPipe) environmentId: string,
    @Body() body: unknown,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.toggles.updateEnvironmentState(
      user,
      organizationId,
      toggleId,
      environmentId,
      readBody(body),
    );
  }

  @Delete(":toggleId")
  async delete(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Param("toggleId", IdParamPipe) toggleId: string,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.toggles.delete(user, organizationId, toggleId);
  }

  @Post(":toggleId/restore")
  async restore(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Param("toggleId", IdParamPipe) toggleId: string,
    @Query("environmentId") environmentId?: string,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.toggles.restore(user, organizationId, toggleId, environmentId);
  }

  @Post(":toggleId/evaluate")
  @HttpCode(200)
  async evaluate(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Param("toggleId", IdParamPipe) toggleId: string,
    @Body() body: unknown,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.toggles.evaluateDraft(user.id, organizationId, toggleId, body);
  }

  @Get(":toggleId/history")
  async history(
    @Req() request: Request,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Param("toggleId", IdParamPipe) toggleId: string,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    return this.toggles.history(user.id, organizationId, toggleId);
  }
}

// Deprecated: use /api/sdk/v1. Remove one release after @toggle-ctrl/js 1.0 is published.
@Controller("public/workspaces")
@UseGuards(LegacySdkLimitGuard)
export class PublicFeatureToggleController {
  constructor(private readonly toggles: FeatureToggleService) {}

  @Post(":organizationId/evaluate")
  @HttpCode(200)
  @Header("Deprecation", "true")
  @Header("Sunset", legacyRoutesSunset)
  async evaluate(
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Body() body: unknown,
    @Headers("x-workspace-sdk-key") sdkKey?: string,
  ) {
    return this.toggles.evaluatePublic(organizationId, sdkKey, body);
  }

  @Get(":organizationId/feature-toggles")
  @Header("Deprecation", "true")
  @Header("Sunset", legacyRoutesSunset)
  async list(
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Headers("x-workspace-sdk-key") sdkKey?: string,
  ) {
    return this.toggles.listPublic(organizationId, sdkKey);
  }
}
