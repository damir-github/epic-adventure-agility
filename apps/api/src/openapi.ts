import { generateKeyPairSync } from "node:crypto";

import type { INestApplication } from "@nestjs/common";
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from "@nestjs/swagger";

import { ADMIN_CSRF_SCHEME, ADMIN_SESSION_SCHEME } from "./admin-auth/admin-session.guard.js";
import { CSRF_COOKIE, SESSION_COOKIE } from "./admin-auth/cookies.js";
import { APP_BEARER_SCHEME } from "./app-auth/app-auth.guard.js";
import { createApp } from "./app.js";
import { ErrorBody } from "./common/errors.js";
import type { AppConfig } from "./config/config.js";

/** Placeholder configuration: the contract does not depend on it. */
const CONTRACT_CONFIG: AppConfig = {
  nodeEnv: "development",
  port: 0,
  logLevel: "silent",
  databaseUrl: "postgresql://contract:contract@localhost:5432/contract",
  redisUrl: "redis://localhost:6379",
  minAppVersion: "0.0.0",
  adminTotpEncKey: Buffer.alloc(32),
  smtp: { host: "localhost", port: 1025, secure: false },
  mailFrom: "contract@localhost",
  accountUrl: "http://localhost/account",
  // A fixed throw-away key: the contract does not depend on it.
  jwtKeys: generateKeyPairSync("ed25519"),
  storage: {
    endpoint: "http://localhost:9000",
    region: "eu-central-1",
    accessKeyId: "contract",
    secretAccessKey: "contract",
    forcePathStyle: true,
    privateBucket: "private",
    mediaBucket: "media",
  },
};

/**
 * Creates the app without initialising it and returns its contract. Needs no database or
 * Redis: both connect lazily, and the app is never initialised or started.
 */
export async function generateOpenApiDocument(): Promise<OpenAPIObject> {
  const app = await createApp(CONTRACT_CONFIG);
  try {
    return buildOpenApiDocument(app);
  } finally {
    await app.close();
  }
}

/**
 * Builds the OpenAPI 3.1 contract from the controllers (TD-03). Written to
 * `packages/api-contract/openapi.json` by `pnpm contract:generate`; the TS, Swift and Kotlin
 * clients are generated from that file.
 */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setOpenAPIVersion("3.1.0")
    .setTitle("Epic Adventure Agility API")
    .setDescription(
      "API for the mobile apps and the admin web app. Errors always use the `ErrorBody` format.",
    )
    .setVersion("v1")
    .addTag("system", "Health and service information")
    .addTag("admin-auth", "Admin sign-in with two-factor authentication (cookie session)")
    .addTag("admin-users", "App users: list, create and invite")
    .addTag("admin-content", "Courses, sections and exercises")
    .addTag("account", "Public account pages: set password from an invitation")
    .addTag("auth", "App sign-in, token refresh and sign-out")
    .addTag("devices", "Signed-in devices of the app user (at most 3)")
    .addCookieAuth(
      SESSION_COOKIE,
      {
        type: "apiKey",
        in: "cookie",
        description: "HttpOnly admin session cookie, set by `adminLogin`.",
      },
      ADMIN_SESSION_SCHEME,
    )
    .addBearerAuth(
      {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "Access token from `login` or `refreshAuth` (EdDSA JWT, 15 minutes).",
      },
      APP_BEARER_SCHEME,
    )
    .addApiKey(
      {
        type: "apiKey",
        in: "header",
        name: "X-CSRF-Token",
        description: `Value of the \`${CSRF_COOKIE}\` cookie (double-submit CSRF protection).`,
      },
      ADMIN_CSRF_SCHEME,
    )
    // Enforced for every route by AppVersionGuard (TS §5.1).
    .addGlobalParameters({
      name: "X-App-Version",
      in: "header",
      required: false,
      description:
        "Version of the mobile app (e.g. `1.2.0`). An older version than the minimum gets 426.",
      schema: { type: "string", pattern: "^\\d+\\.\\d+\\.\\d+$" },
    })
    .addGlobalResponse(
      {
        status: 400,
        type: ErrorBody,
        description: "Bad request, e.g. `INVALID_APP_VERSION`.",
      },
      {
        status: 426,
        type: ErrorBody,
        description: "`UPGRADE_REQUIRED`: the app is older than the minimum version.",
      },
      { status: 500, type: ErrorBody, description: "`INTERNAL_ERROR`." },
    )
    .build();

  return SwaggerModule.createDocument(app, config, { extraModels: [ErrorBody] });
}
