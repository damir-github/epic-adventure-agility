import { Body, Controller, Get, HttpCode, Post, Req, Res } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import type { Request, Response } from "express";

import { ErrorBody } from "../common/errors.js";
import {
  AdminLoginRequest,
  AdminSessionInfo,
  AdminTotpCodeRequest,
  AdminTotpEnrolment,
} from "./admin-auth.dto.js";
import { type AdminSessionContext, AdminAuthService, sessionInfo } from "./admin-auth.service.js";
import { AdminAccess, AdminController, CurrentAdminSession } from "./admin-session.guard.js";
import { clearSessionCookies, readCookie, SESSION_COOKIE, setSessionCookies } from "./cookies.js";

const TAG = "admin-auth";

/** The password step: the only admin route without a session. */
@ApiTags(TAG)
@Controller("admin/auth")
export class AdminSignInController {
  constructor(private readonly auth: AdminAuthService) {}

  @Post("login")
  @HttpCode(200)
  @ApiOperation({
    operationId: "adminLogin",
    summary: "Password step of the admin sign-in",
    description:
      "Sets the session and CSRF cookies for a pending session; `step` says what comes next " +
      "(`enrol` on the first sign-in, otherwise `totp`).",
  })
  @ApiOkResponse({ type: AdminSessionInfo })
  @ApiUnauthorizedResponse({
    type: ErrorBody,
    description: "`INVALID_CREDENTIALS` for a wrong email or password (one generic error).",
  })
  async login(
    @Body() body: AdminLoginRequest,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminSessionInfo> {
    const previous = readCookie(req, SESSION_COOKIE);
    if (previous) await this.auth.signOut(previous);
    const { token, info } = await this.auth.signIn(body.email, body.password);
    setSessionCookies(res, token);
    return info;
  }
}

@AdminController("auth", TAG)
export class AdminAuthController {
  constructor(private readonly auth: AdminAuthService) {}

  @Get("session")
  @AdminAccess("pending")
  @ApiOperation({
    operationId: "getAdminSession",
    summary: "The signed-in admin and the sign-in step reached",
  })
  @ApiOkResponse({ type: AdminSessionInfo })
  session(@CurrentAdminSession() session: AdminSessionContext): AdminSessionInfo {
    return sessionInfo(session);
  }

  @Post("totp")
  @HttpCode(200)
  @AdminAccess("pending")
  @ApiOperation({
    operationId: "adminVerifyTotp",
    summary: "TOTP step of the admin sign-in",
    description: "Accepts the current code ±1 step, each code once. Renews the session cookie.",
  })
  @ApiOkResponse({ type: AdminSessionInfo })
  @ApiBadRequestResponse({
    type: ErrorBody,
    description: "`INVALID_TOTP_CODE` (with `attemptsLeft`), or a malformed code.",
  })
  @ApiConflictResponse({ type: ErrorBody, description: "`TOTP_NOT_ENROLLED`." })
  async verifyTotp(
    @CurrentAdminSession() session: AdminSessionContext,
    @Body() body: AdminTotpCodeRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminSessionInfo> {
    const { token, info } = await this.auth.verifyCode(session, body.code);
    setSessionCookies(res, token);
    return info;
  }

  @Post("totp/enrolment")
  @HttpCode(200)
  @AdminAccess("pending")
  @ApiOperation({
    operationId: "adminStartTotpEnrolment",
    summary: "Start two-factor setup (first sign-in)",
    description: "Returns the secret and QR code; calling it again shows the same secret.",
  })
  @ApiOkResponse({ type: AdminTotpEnrolment })
  @ApiConflictResponse({ type: ErrorBody, description: "`TOTP_ALREADY_ENABLED`." })
  startEnrolment(@CurrentAdminSession() session: AdminSessionContext): Promise<AdminTotpEnrolment> {
    return this.auth.startEnrolment(session);
  }

  @Post("totp/enrolment/confirm")
  @HttpCode(200)
  @AdminAccess("pending")
  @ApiOperation({
    operationId: "adminConfirmTotpEnrolment",
    summary: "Finish two-factor setup with a first code; signs the admin in",
  })
  @ApiOkResponse({ type: AdminSessionInfo })
  @ApiBadRequestResponse({ type: ErrorBody, description: "`INVALID_TOTP_CODE`." })
  @ApiConflictResponse({
    type: ErrorBody,
    description: "`TOTP_ALREADY_ENABLED` or `TOTP_ENROLMENT_NOT_STARTED`.",
  })
  async confirmEnrolment(
    @CurrentAdminSession() session: AdminSessionContext,
    @Body() body: AdminTotpCodeRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminSessionInfo> {
    const { token, info } = await this.auth.confirmEnrolment(session, body.code);
    setSessionCookies(res, token);
    return info;
  }

  @Post("logout")
  @HttpCode(204)
  @AdminAccess("pending")
  @ApiOperation({ operationId: "adminLogout", summary: "Sign out; ends the session on the server" })
  @ApiNoContentResponse({ description: "Signed out; both cookies are cleared." })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    const token = readCookie(req, SESSION_COOKIE);
    if (token) await this.auth.signOut(token);
    clearSessionCookies(res);
  }
}
