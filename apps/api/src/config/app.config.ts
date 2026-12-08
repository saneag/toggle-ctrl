import type { INestApplication } from "@nestjs/common";

import { sdkHttpMiddleware } from "../sdk/sdk-http.middleware.js";
import { ApiExceptionFilter } from "./api-exception.filter.js";
import { configureCors } from "./cors.config.js";
import { configureSwagger } from "./swagger.config.js";

export function configureApp(app: INestApplication): void {
  app.enableShutdownHooks();
  app.setGlobalPrefix("api");
  app.useGlobalFilters(new ApiExceptionFilter());

  app.use("/api/sdk", sdkHttpMiddleware);
  configureCors(app);
  configureSwagger(app);
}
