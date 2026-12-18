import type { INestApplication } from "@nestjs/common";

import helmet from "helmet";

import { requestLoggingMiddleware } from "../logging/request-logging.middleware.js";
import { sdkHttpMiddleware } from "../sdk/sdk-http.middleware.js";
import { ApiExceptionFilter } from "./api-exception.filter.js";
import { configureCors } from "./cors.config.js";
import { configureSwagger } from "./swagger.config.js";

export function configureApp(app: INestApplication): void {
  app.enableShutdownHooks();
  app.setGlobalPrefix("api");
  app.useGlobalFilters(new ApiExceptionFilter());

  // Keep local HTTP usable in browsers that apply upgrade-insecure-requests to localhost.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          upgradeInsecureRequests: process.env.NODE_ENV === "production" ? [] : null,
        },
      },
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.use(requestLoggingMiddleware);
  app.use("/api/sdk", sdkHttpMiddleware);
  configureCors(app);
  configureSwagger(app);
}
