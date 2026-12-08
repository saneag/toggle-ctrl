import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Req } from "@nestjs/common";

import type { Request } from "express";

import { readBody, readSessionCookie } from "./http.util.js";
import { IdParamPipe } from "./id-param.pipe.js";
import { SdkKeyService } from "./sdk-key.service.js";
import { SessionService } from "./session.service.js";

@Controller("organizations/:organizationId/environments/:environmentId/keys")
export class SdkKeyController {
  constructor(
    private readonly keys: SdkKeyService,
    private readonly sessions: SessionService,
  ) {}

  @Get()
  async list(
    @Req() request: Request,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Param("environmentId", IdParamPipe) environmentId: string,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    return this.keys.list(user.id, organizationId, environmentId);
  }

  @Post()
  async create(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Param("environmentId", IdParamPipe) environmentId: string,
    @Body() body: unknown,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.keys.create(user.id, organizationId, environmentId, readBody(body));
  }

  @Patch(":keyId")
  async update(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Param("environmentId", IdParamPipe) environmentId: string,
    @Param("keyId", IdParamPipe) keyId: string,
    @Body() body: unknown,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.keys.update(user.id, organizationId, environmentId, keyId, readBody(body));
  }

  @Post(":keyId/rotate")
  async rotate(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Param("environmentId", IdParamPipe) environmentId: string,
    @Param("keyId", IdParamPipe) keyId: string,
    @Body() body: unknown,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.keys.rotate(user.id, organizationId, environmentId, keyId, readBody(body));
  }

  @Delete(":keyId")
  async revoke(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Param("environmentId", IdParamPipe) environmentId: string,
    @Param("keyId", IdParamPipe) keyId: string,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.keys.revoke(user.id, organizationId, environmentId, keyId);
  }
}
