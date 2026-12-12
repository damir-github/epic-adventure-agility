import { Body, Controller, Get, HttpCode, HttpStatus, Post } from "@nestjs/common";
import {
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";

import { AppAuth, type AppPrincipal, CurrentApp } from "../app-auth/app-auth.guard.js";
import { DevicesService } from "../app-auth/devices.service.js";
import { AppException, ErrorBody } from "../common/errors.js";
import { PrismaService } from "../database/prisma.service.js";
import { AcceptTermsRequest } from "../terms/terms.dto.js";
import { TermsService } from "../terms/terms.service.js";
import { Me } from "./me.dto.js";

/** The signed-in user (TS §5.2). Open while terms are pending, so the app can show them. */
@ApiTags("me")
@Controller("me")
@AppAuth({ termsGate: false })
export class MeController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly devices: DevicesService,
    private readonly terms: TermsService,
  ) {}

  @Get()
  @ApiOperation({
    operationId: "getMe",
    summary: "Profile, devices and terms of the signed-in user",
    description: "Call on every app start; if `pendingTerms` is not empty, show the terms first.",
  })
  @ApiOkResponse({ type: Me })
  async get(@CurrentApp() app: AppPrincipal): Promise<Me> {
    const [user, devices, terms] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: app.userId } }),
      this.devices.list(app.userId, app.deviceId),
      this.terms.forUser(app.userId),
    ]);
    // The guard has just found the user active; only a deletion in between gets here.
    if (!user) throw new AppException("USER_NOT_FOUND", "No such user.", HttpStatus.NOT_FOUND);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      status: user.status,
      devices,
      terms,
      pendingTerms: terms
        .filter((t) => t.acceptedAt === null)
        .map(({ acceptedAt: _acceptedAt, ...version }) => version),
    };
  }

  @Post("terms/accept")
  @HttpCode(204)
  @ApiOperation({
    operationId: "acceptTerms",
    summary: "Accept terms and privacy versions",
    description: "Send the IDs of `pendingTerms` the user accepted.",
  })
  @ApiNoContentResponse({ description: "Recorded." })
  @ApiConflictResponse({
    type: ErrorBody,
    description:
      "`TERMS_VERSION_NOT_CURRENT`: a newer version was published in the meantime " +
      "(`details.versionIds` lists the old ones); call `getMe` and show the new one.",
  })
  async accept(@CurrentApp() app: AppPrincipal, @Body() body: AcceptTermsRequest): Promise<void> {
    await this.terms.accept(app.userId, body.versionIds);
  }
}
