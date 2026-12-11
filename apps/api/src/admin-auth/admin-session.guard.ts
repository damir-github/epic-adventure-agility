import {
  applyDecorators,
  type CanActivate,
  Controller,
  createParamDecorator,
  type ExecutionContext,
  HttpStatus,
  Injectable,
  SetMetadata,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import {
  ApiForbiddenResponse,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import type { Request } from "express";

import { AppException, ErrorBody } from "../common/errors.js";
import { type AdminSessionContext, AdminAuthService } from "./admin-auth.service.js";
import { CSRF_HEADER, csrfMatches, readCookie, SESSION_COOKIE } from "./cookies.js";

/**
 * Who may call an admin route:
 * - `verified`: a fully signed-in admin (password and TOTP). The default for admin controllers.
 * - `pending`: also a session that has passed only the password step (TOTP and enrolment routes).
 */
export type AdminAccessLevel = "verified" | "pending";

const ADMIN_ACCESS = "eaa:admin-access";

/** OpenAPI security schemes: both together (session cookie and CSRF header) on admin routes. */
export const ADMIN_SESSION_SCHEME = "adminSession";
export const ADMIN_CSRF_SCHEME = "adminCsrf";

/**
 * Declares an admin controller under `/v1/admin/<path>`. Every route needs an admin session and
 * the CSRF header; routes are open to verified sessions only unless marked
 * `@AdminAccess("pending")`. The sign-in route itself lives in a controller without this.
 */
export function AdminController(path: string, tag: string): ClassDecorator {
  return applyDecorators(
    Controller(`admin/${path}`),
    SetMetadata(ADMIN_ACCESS, "verified" satisfies AdminAccessLevel),
    ApiTags(tag),
    ApiSecurity({ [ADMIN_SESSION_SCHEME]: [], [ADMIN_CSRF_SCHEME]: [] }),
    ApiUnauthorizedResponse({
      type: ErrorBody,
      description: "`ADMIN_SESSION_REQUIRED`: no session, or it expired.",
    }),
    ApiForbiddenResponse({
      type: ErrorBody,
      description:
        "`CSRF_TOKEN_INVALID`: the CSRF header is missing or wrong. " +
        "`TWO_FACTOR_REQUIRED`: the two-factor step is not done.",
    }),
  );
}

export const AdminAccess = (level: AdminAccessLevel) => SetMetadata(ADMIN_ACCESS, level);

type AdminRequest = Request & { adminSession?: AdminSessionContext };

/** The session of the current admin request (set by `AdminSessionGuard`). */
export const CurrentAdminSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AdminSessionContext => {
    const session = context.switchToHttp().getRequest<AdminRequest>().adminSession;
    if (!session) throw new Error("CurrentAdminSession used on a route without AdminController");
    return session;
  },
);

/** Global guard; acts only on routes of `AdminController` classes (TS §6.4). */
@Injectable()
export class AdminSessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AdminAuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const level = this.reflector.getAllAndOverride<AdminAccessLevel | undefined>(ADMIN_ACCESS, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!level) return true;

    const req = context.switchToHttp().getRequest<AdminRequest>();
    const token = readCookie(req, SESSION_COOKIE);
    if (!token) throw sessionRequired();
    if (!csrfMatches(token, req.header(CSRF_HEADER))) {
      throw new AppException(
        "CSRF_TOKEN_INVALID",
        "Missing or invalid X-CSRF-Token header.",
        HttpStatus.FORBIDDEN,
      );
    }
    const session = await this.auth.resolve(token);
    if (!session) throw sessionRequired();
    if (level === "verified" && !session.verified) {
      throw new AppException(
        "TWO_FACTOR_REQUIRED",
        "Finish the two-factor step first.",
        HttpStatus.FORBIDDEN,
      );
    }
    req.adminSession = session;
    return true;
  }
}

function sessionRequired(): AppException {
  return new AppException(
    "ADMIN_SESSION_REQUIRED",
    "Sign in to the admin web app.",
    HttpStatus.UNAUTHORIZED,
  );
}
