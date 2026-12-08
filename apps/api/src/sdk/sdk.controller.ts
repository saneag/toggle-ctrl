import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  Query,
  Req,
  Res,
  UseFilters,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";

import { type EvaluationReason, evaluateToggle } from "@toggle-ctrl/evaluator";
import type { Response } from "express";

import { readEvaluationUser } from "../auth/targeting-validation.util.js";
import { RulesCacheService } from "./rules-cache.service.js";
import { SdkAuthGuard } from "./sdk-auth.guard.js";
import { SdkError } from "./sdk-error.js";
import { SdkExceptionFilter } from "./sdk-exception.filter.js";
import type { SdkRequest } from "./types/sdk.types.js";

const maxBodyBytes = 16 * 1024;

@ApiTags("sdk")
@Controller("sdk/v1")
@UseFilters(SdkExceptionFilter)
export class SdkController {
  constructor(private readonly rules: RulesCacheService) {}

  @Get("health")
  @ApiOperation({ summary: "Check that the API is running. No key needed." })
  health() {
    return { status: "ok" };
  }

  @Post("flags")
  @HttpCode(200)
  @UseGuards(SdkAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Evaluate every active flag in the key's environment for one user." })
  @ApiQuery({ name: "reasons", required: false, type: Boolean })
  @ApiBody({
    schema: {
      example: { user: { key: "user-123", attributes: { country: "US", plan: "pro" } } },
    },
  })
  @ApiResponse({ status: 200, description: "Flag values for the user." })
  async flags(
    @Req() request: SdkRequest,
    @Body() body: unknown,
    @Query("reasons") reasons?: string,
  ) {
    // Chunked bodies have no Content-Length, so the middleware cannot see their size.
    if (JSON.stringify(body ?? {}).length > maxBodyBytes) {
      throw new BadRequestException("The request body must be at most 16 KB.");
    }
    const user = readEvaluationUser((body as { user?: unknown } | null)?.user);
    const { environment, toggles } = await this.rules.get(request.sdkKey!.environmentId);
    const flags: Record<string, boolean> = {};
    const flagReasons: Record<string, EvaluationReason> = {};
    for (const toggle of toggles) {
      const result = evaluateToggle(toggle, user);
      flags[toggle.name] = result.value;
      flagReasons[toggle.name] = result.reason;
    }
    return {
      environment,
      flags,
      ...(reasons === "true" ? { reasons: flagReasons } : {}),
      evaluatedAt: new Date().toISOString(),
    };
  }

  @Get("rules")
  @UseGuards(SdkAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Download rules for local evaluation. Server keys only." })
  @ApiResponse({ status: 200, description: "Rules for the key's environment." })
  @ApiResponse({ status: 304, description: "Rules did not change since If-None-Match." })
  async getRules(
    @Req() request: SdkRequest,
    @Res({ passthrough: true }) response: Response,
    @Headers("if-none-match") ifNoneMatch?: string,
  ) {
    if (request.sdkKey!.type !== "SERVER") {
      throw new SdkError(403, "KEY_TYPE_NOT_ALLOWED", "This endpoint needs a server key.");
    }
    const { environment, version, toggles } = await this.rules.get(request.sdkKey!.environmentId);
    const etag = `"env-${environment.id}-v${version}"`;
    response.setHeader("ETag", etag);
    response.setHeader("Cache-Control", "no-cache");
    if (ifNoneMatch?.replace(/^W\//, "") === etag) {
      response.status(304);
      return undefined;
    }
    return { environment, version, toggles };
  }
}
