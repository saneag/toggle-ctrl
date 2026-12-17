import type { INestApplication } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";

import { SdkModule } from "../sdk/sdk.module.js";

export function configureSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle("Toggle Ctrl API")
    .setDescription("API documentation")
    .setVersion("1.0")
    .build();

  // The internal dashboard API schema is only served outside production.
  if (process.env.NODE_ENV !== "production") {
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup("api/docs", app, document);
  }

  const sdkConfig = new DocumentBuilder()
    .setTitle("Toggle Ctrl SDK API")
    .setDescription("Public API used by SDKs and backends with an SDK key")
    .setVersion("1")
    .addBearerAuth()
    .build();
  const sdkDocument = SwaggerModule.createDocument(app, sdkConfig, { include: [SdkModule] });
  SwaggerModule.setup("api/sdk/v1/docs", app, sdkDocument, {
    jsonDocumentUrl: "api/sdk/v1/openapi.json",
  });
}
