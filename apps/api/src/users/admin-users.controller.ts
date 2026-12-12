import { Body, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from "@nestjs/common";
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
} from "@nestjs/swagger";

import { AdminController } from "../admin-auth/admin-session.guard.js";
import { ErrorBody } from "../common/errors.js";
import { CreateUserRequest, ListUsersQuery, UserList, UserSummary } from "./users.dto.js";
import { UsersService } from "./users.service.js";

@AdminController("users", "admin-users")
export class AdminUsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @ApiOperation({
    operationId: "listUsers",
    summary: "List users, newest first; search by name or email",
  })
  @ApiOkResponse({ type: UserList })
  list(@Query() query: ListUsersQuery): Promise<UserList> {
    return this.users.list(query);
  }

  @Post()
  @ApiOperation({
    operationId: "createUser",
    summary: "Create a user and email the invitation (valid 7 days)",
  })
  @ApiCreatedResponse({ type: UserSummary })
  @ApiConflictResponse({
    type: ErrorBody,
    description: "`EMAIL_ALREADY_USED`: a user with this email (any case) exists.",
  })
  create(@Body() body: CreateUserRequest): Promise<UserSummary> {
    return this.users.create(body.name, body.email);
  }

  @Get(":id")
  @ApiOperation({ operationId: "getUser", summary: "One user" })
  @ApiOkResponse({ type: UserSummary })
  @ApiNotFoundResponse({ type: ErrorBody, description: "`USER_NOT_FOUND`." })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<UserSummary> {
    return this.users.get(id);
  }

  @Post(":id/invitation")
  @HttpCode(201)
  @ApiOperation({
    operationId: "resendInvitation",
    summary: "Send a new invitation; earlier links stop working",
  })
  @ApiCreatedResponse({ type: UserSummary })
  @ApiNotFoundResponse({ type: ErrorBody, description: "`USER_NOT_FOUND`." })
  @ApiConflictResponse({
    type: ErrorBody,
    description: "`USER_NOT_INVITED`: the user has already set a password.",
  })
  resend(@Param("id", ParseUUIDPipe) id: string): Promise<UserSummary> {
    return this.users.resendInvitation(id);
  }

  @Post(":id/block")
  @HttpCode(200)
  @ApiOperation({
    operationId: "blockUser",
    summary: "Block a user",
    description:
      "The user cannot sign in, and every device is signed out: their next request fails. " +
      "Blocking a blocked user changes nothing.",
  })
  @ApiOkResponse({ type: UserSummary })
  @ApiNotFoundResponse({ type: ErrorBody, description: "`USER_NOT_FOUND`." })
  block(@Param("id", ParseUUIDPipe) id: string): Promise<UserSummary> {
    return this.users.block(id);
  }

  @Post(":id/unblock")
  @HttpCode(200)
  @ApiOperation({
    operationId: "unblockUser",
    summary: "Unblock a user",
    description:
      "Back to `active` (or `invited` if no password was set yet). Devices stay signed out; " +
      "the user signs in again.",
  })
  @ApiOkResponse({ type: UserSummary })
  @ApiNotFoundResponse({ type: ErrorBody, description: "`USER_NOT_FOUND`." })
  unblock(@Param("id", ParseUUIDPipe) id: string): Promise<UserSummary> {
    return this.users.unblock(id);
  }
}
