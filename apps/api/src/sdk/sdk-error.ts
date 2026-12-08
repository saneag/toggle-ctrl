import { HttpException } from "@nestjs/common";

import type { SdkErrorBody, SdkErrorCode } from "./types/sdk.types.js";

export class SdkError extends HttpException {
  constructor(
    status: number,
    readonly code: SdkErrorCode,
    message: string,
  ) {
    super(message, status);
  }
}

export function sdkErrorBody(code: SdkErrorCode, message: string): SdkErrorBody {
  return { error: { code, message } };
}
