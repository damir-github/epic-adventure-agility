import { HttpException, HttpStatus } from "@nestjs/common";

/** The body of every error response (TS §5.1). */
export interface ErrorBody {
  error: { code: string; message: string; details?: Record<string, unknown> };
}

/**
 * An error with a stable `code` the apps map to localized texts (NFR-07).
 * Codes are UPPER_SNAKE_CASE and never change once released.
 */
export class AppException extends HttpException {
  constructor(
    readonly code: string,
    message: string,
    status: HttpStatus | number,
    readonly details?: Record<string, unknown>,
  ) {
    super(message, status);
  }
}

/** Stable codes for errors that are not raised as `AppException`. */
export const STATUS_CODES: Readonly<Record<number, string>> = {
  400: "BAD_REQUEST",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  405: "METHOD_NOT_ALLOWED",
  409: "CONFLICT",
  413: "PAYLOAD_TOO_LARGE",
  415: "UNSUPPORTED_MEDIA_TYPE",
  422: "UNPROCESSABLE_ENTITY",
  426: "UPGRADE_REQUIRED",
  429: "TOO_MANY_REQUESTS",
  500: "INTERNAL_ERROR",
  503: "SERVICE_UNAVAILABLE",
};
