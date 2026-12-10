import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

import { Module } from "@nestjs/common";
import { LoggerModule } from "nestjs-pino";

import { AppConfig } from "../config/config.js";

export const REQUEST_ID_HEADER = "X-Request-Id";
const VALID_REQUEST_ID = /^[\w.:-]{1,128}$/;

/** Reuses a well-formed incoming request ID (e.g. from a proxy), else creates one. */
export function requestId(req: IncomingMessage, res: ServerResponse): string {
  const incoming = req.headers["x-request-id"];
  const id =
    typeof incoming === "string" && VALID_REQUEST_ID.test(incoming) ? incoming : randomUUID();
  res.setHeader(REQUEST_ID_HEADER, id);
  return id;
}

/** JSON logs (pino) with a request ID on every line of a request (TS §14). */
@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        pinoHttp: {
          level: config.logLevel,
          genReqId: requestId,
          // Never log credentials (TS §14 Logging).
          redact: {
            paths: ["req.headers.authorization", "req.headers.cookie", 'res.headers["set-cookie"]'],
            censor: "[redacted]",
          },
          customLogLevel: (_req, res, error) =>
            error || res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info",
        },
      }),
    }),
  ],
})
export class LoggingModule {}
