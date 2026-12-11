import { type INestApplication, type Type, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Logger } from "nestjs-pino";

import { AppModule } from "./app.module.js";
import { type AppConfig } from "./config/config.js";

/** Creates the HTTP application (used by `main.ts` and the integration tests). */
export async function createApp(
  config: AppConfig,
  extraModules: Type[] = [],
): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.forRoot(config, extraModules),
    {
      bufferLogs: true,
    },
  );
  app.useLogger(app.get(Logger));
  app.setGlobalPrefix("v1");
  // DTO validation on every endpoint (TS §14): unknown properties are refused.
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.disable("x-powered-by");
  app.enableShutdownHooks();
  return app;
}
