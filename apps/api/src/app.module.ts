import { Module } from "@nestjs/common";

import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { AuthModule } from "./auth/auth.module.js";
import { BillingModule } from "./billing/billing.module.js";
import { HealthController } from "./health/health.controller.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { SdkModule } from "./sdk/sdk.module.js";

@Module({
  imports: [PrismaModule, AuthModule, BillingModule, SdkModule],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
