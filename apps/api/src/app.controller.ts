import { Controller, Get } from "@nestjs/common";

import { AppService } from "./app.service.js";
import type { AppVersion } from "./app.types.js";

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get("version")
  getVersion(): AppVersion {
    return this.appService.getVersion();
  }
}
