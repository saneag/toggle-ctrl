import { Module } from "@nestjs/common";

import { EmailService } from "../auth/email.service.js";
import { PlansModule } from "../plans/plans.module.js";
import { Clock } from "./clock.js";
import { QuotaService } from "./quota.service.js";
import { RateLimitService } from "./rate-limit.service.js";
import { UsageService } from "./usage.service.js";

@Module({
  imports: [PlansModule],
  providers: [Clock, EmailService, UsageService, RateLimitService, QuotaService],
  exports: [UsageService, RateLimitService, QuotaService],
})
export class UsageModule {}
