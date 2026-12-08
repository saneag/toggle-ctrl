import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";

import { SdkKeyAuthService } from "../auth/sdk-key-auth.service.js";
import { SdkError } from "./sdk-error.js";
import type { SdkRequest } from "./types/sdk.types.js";

const bearerPattern = /^Bearer (\S+)$/;

@Injectable()
export class SdkAuthGuard implements CanActivate {
  constructor(private readonly keys: SdkKeyAuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SdkRequest>();
    const header = request.headers.authorization;
    if (!header) throw new SdkError(401, "MISSING_KEY", "An SDK key is required.");
    const key = bearerPattern.exec(header)?.[1];
    if (!key) throw invalidKey();

    try {
      request.sdkKey = await this.keys.authenticate({
        key,
        origin: request.headers.origin,
        allowedTypes: ["CLIENT", "SERVER"],
      });
    } catch (error) {
      if (error instanceof UnauthorizedException) throw invalidKey();
      if (error instanceof ForbiddenException) {
        throw new SdkError(403, "ORIGIN_NOT_ALLOWED", "This origin is not allowed for this key.");
      }
      throw error;
    }
    return true;
  }
}

function invalidKey(): SdkError {
  return new SdkError(401, "INVALID_KEY", "The SDK key is not valid.");
}
