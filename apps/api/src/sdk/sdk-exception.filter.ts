import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  Logger,
  PayloadTooLargeException,
} from "@nestjs/common";

import type { Request, Response } from "express";

import { SdkError, sdkErrorBody } from "./sdk-error.js";

@Catch()
export class SdkExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(SdkExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();

    if (exception instanceof SdkError) {
      if (exception.retryAfterSeconds) {
        response.setHeader("Retry-After", String(exception.retryAfterSeconds));
      }
      response.status(exception.getStatus()).json(sdkErrorBody(exception.code, exception.message));
      return;
    }
    if (exception instanceof BadRequestException) {
      response.status(400).json(sdkErrorBody("INVALID_REQUEST", exception.message));
      return;
    }
    if (exception instanceof PayloadTooLargeException) {
      response.status(400).json(sdkErrorBody("INVALID_REQUEST", "The request body is too large."));
      return;
    }
    const request = context.getRequest<Request>();
    this.logger.error(
      `Unhandled error for ${request.method} ${request.path}`,
      exception instanceof Error ? exception.stack : String(exception),
    );
    response.status(500).json(sdkErrorBody("INTERNAL", "An unexpected server error occurred."));
  }
}
