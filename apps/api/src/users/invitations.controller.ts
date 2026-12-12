import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiGoneResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";

import { ErrorBody } from "../common/errors.js";
import { InvitationsService } from "./invitations.service.js";
import { AcceptInvitationRequest, InvitationInfo } from "./users.dto.js";

const TOKEN_PARAM = { name: "token", description: "The token from the invitation link." };
const INVALID = { type: ErrorBody, description: "`INVITATION_INVALID`: unknown link." };
const GONE = {
  type: ErrorBody,
  description:
    "`INVITATION_EXPIRED` (older than 7 days), `INVITATION_USED` or `INVITATION_REPLACED` " +
    "(a newer invitation was sent).",
};

/** Public set-password page of the invitation email (no session; TS §6.1). */
@ApiTags("account")
@Controller("auth/invitations")
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Get(":token")
  @ApiOperation({
    operationId: "getInvitation",
    summary: "Check an invitation link; returns the name and email to show",
  })
  @ApiParam(TOKEN_PARAM)
  @ApiOkResponse({ type: InvitationInfo })
  @ApiNotFoundResponse(INVALID)
  @ApiGoneResponse(GONE)
  info(@Param("token") token: string): Promise<InvitationInfo> {
    return this.invitations.info(token);
  }

  @Post(":token/accept")
  @HttpCode(204)
  @ApiOperation({
    operationId: "acceptInvitation",
    summary: "Set the password; the account becomes active",
  })
  @ApiParam(TOKEN_PARAM)
  @ApiNoContentResponse({ description: "Password set; the user can sign in in the app." })
  @ApiBadRequestResponse({
    type: ErrorBody,
    description: "`PASSWORD_TOO_SHORT` (with `minLength`) or `PASSWORD_TOO_COMMON`.",
  })
  @ApiNotFoundResponse(INVALID)
  @ApiGoneResponse(GONE)
  accept(@Param("token") token: string, @Body() body: AcceptInvitationRequest): Promise<void> {
    return this.invitations.accept(token, body.password);
  }
}
