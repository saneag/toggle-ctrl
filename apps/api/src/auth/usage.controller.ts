import { Controller, Get, Param, Query, Req } from "@nestjs/common";

import type { Request } from "express";

import { readSessionCookie } from "./http.util.js";
import { IdParamPipe } from "./id-param.pipe.js";
import { SessionService } from "./session.service.js";
import { UsageReportService } from "./usage-report.service.js";

@Controller("organizations/:organizationId/usage")
export class UsageController {
  constructor(
    private readonly report: UsageReportService,
    private readonly sessions: SessionService,
  ) {}

  @Get()
  async get(
    @Req() request: Request,
    @Param("organizationId", IdParamPipe) organizationId: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    return this.report.get(user.id, organizationId, from, to);
  }
}
