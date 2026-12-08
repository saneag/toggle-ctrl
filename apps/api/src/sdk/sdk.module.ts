import { Module } from "@nestjs/common";

import { SdkKeyAuthService } from "../auth/sdk-key-auth.service.js";
import { UsageModule } from "../usage/usage.module.js";
import { RulesCacheService } from "./rules-cache.service.js";
import { SdkAuthGuard } from "./sdk-auth.guard.js";
import { SdkController } from "./sdk.controller.js";

@Module({
  imports: [UsageModule],
  controllers: [SdkController],
  providers: [SdkKeyAuthService, SdkAuthGuard, RulesCacheService],
  exports: [RulesCacheService],
})
export class SdkModule {}
