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

/**
 * Path segments that carry a secret token and must not reach the logs: the API routes of email
 * links and the account pages they open (seen in the `Referer` header).
 */
const TOKEN_IN_PATH = /(\/(?:auth\/invitations|invite|reset)\/)[^/?#]+/g;

/** The request URL with tokens replaced, for logging (TS §14). */
export function redactUrl(url: string): string {
  return url.replace(TOKEN_IN_PATH, "$1[redacted]");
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
          serializers: {
            req: (req: { url?: string; params?: unknown; headers?: Record<string, unknown> }) => {
              if (req.url) req.url = redactUrl(req.url);
              // Route params repeat the path (and so the tokens); the URL already shows them.
              delete req.params;
              const referer = req.headers?.referer;
              // A copy: the serialized request shares its headers object with the live request.
              if (typeof referer === "string") {
                req.headers = { ...req.headers, referer: redactUrl(referer) };
              }
              return req;
            },
          },
          customLogLevel: (_req, res, error) =>
            error || res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info",
        },
      }),
    }),
  ],
})
export class LoggingModule {}
