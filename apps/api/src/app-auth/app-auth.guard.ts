import {
  applyDecorators,
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  HttpStatus,
  Injectable,
  SetMetadata,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ApiBearerAuth, ApiUnauthorizedResponse } from "@nestjs/swagger";
import type { Request } from "express";

import { AppException, ErrorBody } from "../common/errors.js";
import { type AccessClaims, AppTokens } from "./app-tokens.js";
import { AuthStatusCache } from "./auth-status.cache.js";
import { DevicesService } from "./devices.service.js";

/**
 * What an app route accepts as `Authorization: Bearer`:
 * - `access`: an access token (the default).
 * - `accessOrTicket`: also the login ticket of a `409 DEVICE_LIMIT_REACHED` (device routes).
 */
export type AppAuthMode = "access" | "accessOrTicket";

const APP_AUTH = "eaa:app-auth";

/** OpenAPI security scheme of app routes. */
export const APP_BEARER_SCHEME = "appBearer";

/** The caller of an app route. `deviceId` is absent for a login ticket. */
export interface AppPrincipal {
  userId: string;
  deviceId?: string;
}

/** Marks an app route (or controller) that needs a signed-in app (TS §5.1, §6.2). */
export function AppAuth(mode: AppAuthMode = "access"): ClassDecorator & MethodDecorator {
  return applyDecorators(
    SetMetadata(APP_AUTH, mode),
    ApiBearerAuth(APP_BEARER_SCHEME),
    ApiUnauthorizedResponse({
      type: ErrorBody,
      description:
        mode === "access"
          ? "`ACCESS_TOKEN_INVALID`: missing, expired or invalid access token; refresh it. " +
            "`DEVICE_SIGNED_OUT`: this device was signed out (or the password changed); sign " +
            "in again. `ACCOUNT_BLOCKED`: the user is blocked."
          : "`ACCESS_TOKEN_INVALID`: missing, expired or invalid access token or login ticket. " +
            "`DEVICE_SIGNED_OUT`: this device was signed out; sign in again. " +
            "`ACCOUNT_BLOCKED`: the user is blocked.",
    }),
  );
}

type AppRequest = Request & { appPrincipal?: AppPrincipal };

/** The caller of the current app request (set by `AppAuthGuard`). */
export const CurrentApp = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AppPrincipal => {
    const principal = context.switchToHttp().getRequest<AppRequest>().appPrincipal;
    if (!principal) throw new Error("CurrentApp used on a route without AppAuth");
    return principal;
  },
);

/**
 * Global guard; acts only on routes marked `@AppAuth`. Checks the JWT, then the user and device
 * status in the Redis cache (TS §6.2): a blocked user, a signed-out device or a changed password
 * fails on the next request. Records the device's last use.
 */
@Injectable()
export class AppAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: AppTokens,
    private readonly devices: DevicesService,
    private readonly status: AuthStatusCache,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const mode = this.reflector.getAllAndOverride<AppAuthMode | undefined>(APP_AUTH, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!mode) return true;

    const req = context.switchToHttp().getRequest<AppRequest>();
    const token = bearerToken(req);
    if (!token) throw accessTokenInvalid();

    const claims = await this.tokens.verifyAccessToken(token);
    if (claims) {
      await this.checkAccess(claims);
      req.appPrincipal = { userId: claims.sub, deviceId: claims.did };
      await this.devices.touch(claims.did);
      return true;
    }
    if (mode === "accessOrTicket") {
      const userId = await this.tokens.verifyLoginTicket(token);
      if (userId) {
        await this.checkUser(userId);
        req.appPrincipal = { userId };
        return true;
      }
    }
    throw accessTokenInvalid();
  }

  private async checkAccess(claims: AccessClaims): Promise<void> {
    const [user, device] = await Promise.all([
      this.status.user(claims.sub),
      this.status.device(claims.did),
    ]);
    if (user.status === "blocked") throw accountBlocked();
    if (
      user.status !== "active" ||
      user.pwd !== claims.pwd ||
      device.revoked ||
      device.userId !== claims.sub
    ) {
      throw deviceSignedOut();
    }
  }

  private async checkUser(userId: string): Promise<void> {
    const user = await this.status.user(userId);
    if (user.status === "blocked") throw accountBlocked();
    if (user.status !== "active") throw accessTokenInvalid();
  }
}

function bearerToken(req: Request): string | undefined {
  const header = req.header("authorization");
  const match = header ? /^Bearer\s+(\S+)$/i.exec(header) : null;
  return match?.[1];
}

function accountBlocked(): AppException {
  return new AppException(
    "ACCOUNT_BLOCKED",
    "This account is blocked. Contact the school.",
    HttpStatus.UNAUTHORIZED,
  );
}

function deviceSignedOut(): AppException {
  return new AppException(
    "DEVICE_SIGNED_OUT",
    "This device was signed out. Sign in again.",
    HttpStatus.UNAUTHORIZED,
  );
}

function accessTokenInvalid(): AppException {
  return new AppException(
    "ACCESS_TOKEN_INVALID",
    "Missing, expired or invalid access token.",
    HttpStatus.UNAUTHORIZED,
  );
}
