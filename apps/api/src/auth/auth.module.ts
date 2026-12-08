import { Module } from "@nestjs/common";

import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { EmailService } from "./email.service.js";
import { EnvironmentController } from "./environment.controller.js";
import { EnvironmentService } from "./environment.service.js";
import { FeatureToggleRetentionService } from "./feature-toggle-retention.service.js";
import {
  FeatureToggleController,
  PublicFeatureToggleController,
} from "./feature-toggle.controller.js";
import { FeatureToggleService } from "./feature-toggle.service.js";
import { InvitationController } from "./invitation.controller.js";
import { InvitationService } from "./invitation.service.js";
import { MembershipController } from "./membership.controller.js";
import { MembershipService } from "./membership.service.js";
import { OrganizationController } from "./organization.controller.js";
import { OrganizationService } from "./organization.service.js";
import { SdkKeyAuthService } from "./sdk-key-auth.service.js";
import { SdkKeyController } from "./sdk-key.controller.js";
import { SdkKeyService } from "./sdk-key.service.js";
import { SessionService } from "./session.service.js";

@Module({
  controllers: [
    AuthController,
    OrganizationController,
    MembershipController,
    InvitationController,
    EnvironmentController,
    FeatureToggleController,
    SdkKeyController,
    PublicFeatureToggleController,
  ],
  providers: [
    AuthService,
    SessionService,
    OrganizationService,
    MembershipService,
    InvitationService,
    EmailService,
    EnvironmentService,
    SdkKeyService,
    SdkKeyAuthService,
    FeatureToggleService,
    FeatureToggleRetentionService,
  ],
})
export class AuthModule {}
