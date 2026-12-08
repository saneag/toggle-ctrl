import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Put,
  Req,
} from "@nestjs/common";

import type { Request } from "express";

import { EnvironmentService } from "./environment.service.js";
import { readBody, readSessionCookie } from "./http.util.js";
import { IdParamPipe } from "./id-param.pipe.js";
import { SessionService } from "./session.service.js";

@Controller("organizations/:organizationId/environments")
export class EnvironmentController {
  constructor(
    private readonly environments: EnvironmentService,
    private readonly sessions: SessionService,
  ) {}

  @Get()
  async list(
    @Req() request: Request,
    @Param("organizationId", IdParamPipe) organizationId: string,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    return this.environments.list(user.id, organizationId);
  }

  @Post()
  async create(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Body() body: unknown,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.environments.create(user.id, organizationId, readBody(body));
  }

  @Put("order")
  async reorder(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Body() body: unknown,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.environments.reorder(user.id, organizationId, readBody(body));
  }

  @Patch(":environmentId")
  async update(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Param("environmentId", IdParamPipe) environmentId: string,
    @Body() body: unknown,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.environments.update(user.id, organizationId, environmentId, readBody(body));
  }

  @Delete(":environmentId")
  async delete(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Param("environmentId", IdParamPipe) environmentId: string,
    @Body() body: unknown,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.environments.delete(user.id, organizationId, environmentId, readBody(body));
  }
}
