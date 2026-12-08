import { Controller, Get, Req } from "@nestjs/common";

import type { Request } from "express";

import { readSessionCookie } from "./http.util.js";
import { PlanReportService } from "./plan-report.service.js";
import { SessionService } from "./session.service.js";

@Controller("plan")
export class PlanController {
  constructor(
    private readonly report: PlanReportService,
    private readonly sessions: SessionService,
  ) {}

  @Get()
  async get(@Req() request: Request) {
    const user = await this.sessions.authenticate(readSessionCookie(request));
    return this.report.get(user.id);
  }
}
