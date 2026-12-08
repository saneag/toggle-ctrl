import { Module } from "@nestjs/common";

import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { AuthModule } from "./auth/auth.module.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { SdkModule } from "./sdk/sdk.module.js";

@Module({
  imports: [PrismaModule, AuthModule, SdkModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
