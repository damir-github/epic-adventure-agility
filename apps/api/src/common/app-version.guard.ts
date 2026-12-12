import { type CanActivate, type ExecutionContext, HttpStatus, Injectable } from "@nestjs/common";
import type { Request } from "express";

import { AppConfig } from "../config/config.js";
import { compareVersions, parseVersion, type Version } from "./app-version.js";
import { AppException } from "./errors.js";

/**
 * Rejects apps older than `MIN_APP_VERSION` with `426 UPGRADE_REQUIRED` (TS §5.1).
 * Requests without `X-App-Version` (admin web app, monitoring) are not affected.
 */
@Injectable()
export class AppVersionGuard implements CanActivate {
  private readonly minimum: Version;

  constructor(private readonly config: AppConfig) {
    const minimum = parseVersion(config.minAppVersion);
    if (!minimum) throw new Error(`Invalid MIN_APP_VERSION: ${config.minAppVersion}`);
    this.minimum = minimum;
  }

  canActivate(context: ExecutionContext): boolean {
    const header = context.switchToHttp().getRequest<Request>().header("x-app-version");
    if (header === undefined) return true;

    const version = parseVersion(header);
    if (!version) {
      throw new AppException(
        "INVALID_APP_VERSION",
        "X-App-Version must be a version like 1.2.3",
        HttpStatus.BAD_REQUEST,
      );
    }
    if (compareVersions(version, this.minimum) < 0) {
      throw new AppException(
        "UPGRADE_REQUIRED",
        "This app version is no longer supported. Please update the app.",
        426,
        { minVersion: this.config.minAppVersion },
      );
    }
    return true;
  }
}
