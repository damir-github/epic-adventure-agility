import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import {
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";

import { ErrorBody } from "../common/errors.js";
import {
  AppLoginRequest,
  AuthTokens,
  DeviceLimitErrorBody,
  DeviceList,
  RefreshRequest,
} from "./app-auth.dto.js";
import { AppAuth, type AppPrincipal, CurrentApp } from "./app-auth.guard.js";
import { AppAuthService } from "./app-auth.service.js";
import { DevicesService } from "./devices.service.js";

/** App sign-in, token refresh and sign-out (TS §5.2, §6.2, §6.3). */
@ApiTags("auth")
@Controller("auth")
export class AppAuthController {
  constructor(private readonly auth: AppAuthService) {}

  @Post("login")
  @HttpCode(200)
  @ApiOperation({
    operationId: "login",
    summary: "Sign in on this device",
    description:
      "Registers the device (or reuses its place when the same install ID signs in again) and " +
      "returns an access token (15 minutes) and a refresh token.",
  })
  @ApiOkResponse({ type: AuthTokens })
  @ApiUnauthorizedResponse({
    type: ErrorBody,
    description: "`INVALID_CREDENTIALS`: wrong email or password, or the account is not set up.",
  })
  @ApiForbiddenResponse({ type: ErrorBody, description: "`ACCOUNT_BLOCKED`." })
  @ApiConflictResponse({
    type: DeviceLimitErrorBody,
    description:
      "`DEVICE_LIMIT_REACHED`: signed in on 3 devices already. `details` lists them and holds a " +
      "login ticket for `signOutDevice`; then sign in again.",
  })
  login(@Body() body: AppLoginRequest): Promise<AuthTokens> {
    return this.auth.login(body);
  }

  @Post("refresh")
  @HttpCode(200)
  @ApiOperation({
    operationId: "refreshAuth",
    summary: "New tokens for a refresh token",
    description:
      "Each refresh token works once. Using one a second time signs the device out (it may " +
      "have been copied).",
  })
  @ApiOkResponse({ type: AuthTokens })
  @ApiUnauthorizedResponse({
    type: ErrorBody,
    description: "`REFRESH_TOKEN_INVALID`: sign in again.",
  })
  refresh(@Body() body: RefreshRequest): Promise<AuthTokens> {
    return this.auth.refresh(body.refreshToken);
  }

  @Post("logout")
  @HttpCode(204)
  @AppAuth()
  @ApiOperation({
    operationId: "logout",
    summary: "Sign out this device",
    description: "Frees the device's place; its refresh token stops working.",
  })
  @ApiNoContentResponse({ description: "Signed out." })
  async logout(@CurrentApp() app: AppPrincipal): Promise<void> {
    await this.auth.logout(app.userId, app.deviceId!);
  }
}

/** The user's signed-in devices (TS §5.2, FR-AUTH-07). */
@ApiTags("devices")
@Controller("devices")
@AppAuth("accessOrTicket")
export class DevicesController {
  constructor(private readonly devices: DevicesService) {}

  @Get()
  @ApiOperation({
    operationId: "listDevices",
    summary: "Signed-in devices",
    description: "Also accepts the login ticket of `DEVICE_LIMIT_REACHED`.",
  })
  @ApiOkResponse({ type: DeviceList })
  list(@CurrentApp() app: AppPrincipal): Promise<DeviceList> {
    return this.devices.list(app.userId, app.deviceId);
  }

  @Delete(":id")
  @HttpCode(204)
  @ApiOperation({
    operationId: "signOutDevice",
    summary: "Sign out a device",
    description:
      "Frees the device's place. Also accepts the login ticket of `DEVICE_LIMIT_REACHED`, so " +
      "the sign-in can be retried.",
  })
  @ApiParam({ name: "id", format: "uuid" })
  @ApiNoContentResponse({ description: "Signed out (also when it already was)." })
  @ApiNotFoundResponse({ type: ErrorBody, description: "`DEVICE_NOT_FOUND`." })
  async signOut(
    @CurrentApp() app: AppPrincipal,
    @Param("id", new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.devices.signOut(
      app.userId,
      id,
      app.deviceId ? "signed-out-by-user" : "device-limit",
    );
  }
}
