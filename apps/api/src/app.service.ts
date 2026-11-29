import { Injectable } from "@nestjs/common";

import type { AppVersion } from "./app.types.js";

@Injectable()
export class AppService {
  getHello(): string {
    return "Hello World!";
  }

  getVersion(): AppVersion {
    return {
      commit: process.env.GIT_COMMIT || "unknown",
      builtAt: process.env.BUILT_AT || null,
      environment: process.env.NODE_ENV || "development",
    };
  }
}
