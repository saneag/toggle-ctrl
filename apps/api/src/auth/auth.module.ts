import { Module } from "@nestjs/common";

import { PlansModule } from "../plans/plans.module.js";
import { SdkModule } from "../sdk/sdk.module.js";
import { UsageModule } from "../usage/usage.module.js";
import { AuthRateLimitGuard } from "./auth-rate-limit.guard.js";
import { AuthRateLimitService } from "./auth-rate-limit.service.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { DataExportService } from "./data-export.service.js";
import { EmailService } from "./email.service.js";
import { EnvironmentController } from "./environment.controller.js";
import { EnvironmentService } from "./environment.service.js";
import { FeatureToggleRetentionService } from "./feature-toggle-retention.service.js";
import {
  FeatureToggleController,
  PublicFeatureToggleController,
} from "./feature-toggle.controller.js";
import { FeatureToggleService } from "./feature-toggle.service.js";
import { InactivityWarningService } from "./inactivity-warning.service.js";
import { InvitationController } from "./invitation.controller.js";
import { InvitationService } from "./invitation.service.js";
import { LegacySdkKeyController } from "./legacy-sdk-key.controller.js";
import { LegacySdkLimitGuard } from "./legacy-sdk-limit.guard.js";
import { MembershipController } from "./membership.controller.js";
import { MembershipService } from "./membership.service.js";
import { OrganizationController } from "./organization.controller.js";
import { OrganizationService } from "./organization.service.js";
import { PlanReportService } from "./plan-report.service.js";
import { PlanController } from "./plan.controller.js";
import { SdkKeyController } from "./sdk-key.controller.js";
import { SdkKeyService } from "./sdk-key.service.js";
import { SessionService } from "./session.service.js";
import { UsageReportService } from "./usage-report.service.js";
import { UsageController } from "./usage.controller.js";

@Module({
  imports: [PlansModule, SdkModule, UsageModule],
  controllers: [
    AuthController,
    OrganizationController,
    MembershipController,
    InvitationController,
    EnvironmentController,
    FeatureToggleController,
    SdkKeyController,
    UsageController,
    PlanController,
    PublicFeatureToggleController,
    LegacySdkKeyController,
  ],
  providers: [
    AuthService,
    AuthRateLimitService,
    AuthRateLimitGuard,
    LegacySdkLimitGuard,
    DataExportService,
    SessionService,
    OrganizationService,
    MembershipService,
    InvitationService,
    EmailService,
    EnvironmentService,
    SdkKeyService,
    FeatureToggleService,
    FeatureToggleRetentionService,
    InactivityWarningService,
    UsageReportService,
    PlanReportService,
  ],
})
export class AuthModule {}
