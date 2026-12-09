import { Module } from "@nestjs/common";

import { EmailService } from "../auth/email.service.js";
import { SessionService } from "../auth/session.service.js";
import { UsageModule } from "../usage/usage.module.js";
import { BILLING_PROVIDER, createBillingProvider } from "./billing-provider.factory.js";
import { BillingSyncService } from "./billing-sync.service.js";
import { BillingController } from "./billing.controller.js";
import { BillingService } from "./billing.service.js";

@Module({
  imports: [UsageModule],
  controllers: [BillingController],
  providers: [
    { provide: BILLING_PROVIDER, useFactory: createBillingProvider },
    SessionService,
    EmailService,
    BillingService,
    BillingSyncService,
  ],
})
export class BillingModule {}
