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

  // The SDK API is called cross-origin by design. The CSP is relaxed outside production only so
  // the Swagger UI can load its inline assets.
  app.use(
    helmet({
      contentSecurityPolicy: process.env.NODE_ENV === "production" ? undefined : false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.use(requestLoggingMiddleware);
  app.use("/api/sdk", sdkHttpMiddleware);
  configureCors(app);
  configureSwagger(app);
}
