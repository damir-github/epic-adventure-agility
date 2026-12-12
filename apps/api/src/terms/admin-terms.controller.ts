import { Body, Get, Post } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from "@nestjs/swagger";

import type { AdminSessionContext } from "../admin-auth/admin-auth.service.js";
import { AdminController, CurrentAdminSession } from "../admin-auth/admin-session.guard.js";
import { ErrorBody } from "../common/errors.js";
import {
  AdminTermsVersionList,
  PublishTermsVersionRequest,
  TermsVersionInfo,
} from "./terms.dto.js";
import { TermsService } from "./terms.service.js";

/** Terms of use and privacy policy versions (TS §5.3, FR-AUTH-03). */
@AdminController("terms-versions", "admin-terms")
export class AdminTermsController {
  constructor(private readonly terms: TermsService) {}

  @Get()
  @ApiOperation({
    operationId: "listTermsVersions",
    summary: "All published versions, newest first, with how many active users accepted each",
  })
  @ApiOkResponse({ type: AdminTermsVersionList })
  list(): Promise<AdminTermsVersionList> {
    return this.terms.adminList();
  }

  @Post()
  @ApiOperation({
    operationId: "publishTermsVersion",
    summary: "Publish a new version of the terms of use or the privacy policy",
    description:
      "The new version is current at once: every user must accept it before using the app " +
      "again. A published version cannot be changed or withdrawn; publish a newer one.",
  })
  @ApiCreatedResponse({ type: TermsVersionInfo })
  @ApiBadRequestResponse({
    type: ErrorBody,
    description: "`BAD_REQUEST`, e.g. the URL is not HTTPS.",
  })
  @ApiConflictResponse({
    type: ErrorBody,
    description: "`TERMS_VERSION_EXISTS`: this kind already has a version with this name.",
  })
  publish(
    @CurrentAdminSession() session: AdminSessionContext,
    @Body() body: PublishTermsVersionRequest,
  ): Promise<TermsVersionInfo> {
    return this.terms.publish(body, session.admin.id);
  }
}
