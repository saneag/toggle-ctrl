import { Controller, Delete, Headers, Param, Req } from "@nestjs/common";

import type { Request } from "express";

import { assertAllowedOrigin, readSessionCookie } from "./http.util.js";
import { IdParamPipe } from "./id-param.pipe.js";
import { SdkKeyService } from "./sdk-key.service.js";
import { SessionService } from "./session.service.js";

// Deprecated: lets admins revoke a workspace's legacy tc_live_ key before the routes sunset.
@Controller("organizations/:organizationId/legacy-sdk-key")
export class LegacySdkKeyController {
  constructor(
    private readonly keys: SdkKeyService,
    private readonly sessions: SessionService,
  ) {}

  @Delete()
  async revoke(
    @Req() request: Request,
    @Headers("x-csrf-token") csrf: string,
    @Param("organizationId", IdParamPipe) organizationId: string,
  ) {
    assertAllowedOrigin(request);
    const user = await this.sessions.authenticate(readSessionCookie(request));
    await this.sessions.validateCsrf(user.sessionId, csrf);
    return this.keys.revokeLegacy(user.id, organizationId);
  }
}
