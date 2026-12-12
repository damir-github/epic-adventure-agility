import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import {
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from "class-validator";

import { MAX_PASSWORD_LENGTH } from "../common/passwords.js";

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);

export const USER_STATUSES = ["invited", "active", "blocked"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

/** `invited` lists only users whose invitation is still valid; `invitation_expired` the others. */
export const USER_STATUS_FILTERS = ["invited", "invitation_expired", "active", "blocked"] as const;
export type UserStatusFilter = (typeof USER_STATUS_FILTERS)[number];

export class CreateUserRequest {
  @ApiProperty({ example: "Eva Novak", minLength: 1, maxLength: 100 })
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  name!: string;

  @ApiProperty({ example: "eva.novak@example.com", maxLength: 254 })
  @Transform(trim)
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

/** Changes to a user; omitted fields stay as they are (FR-ADM-USER-07). */
export class UpdateUserRequest {
  @ApiPropertyOptional({ example: "Eva Novak", minLength: 1, maxLength: 100 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  name?: string;

  @ApiPropertyOptional({
    example: "eva.novak@example.org",
    maxLength: 254,
    description:
      "New sign-in email. Notices go to the old and the new address; devices stay signed in.",
  })
  @IsOptional()
  @Transform(trim)
  @IsEmail()
  @MaxLength(254)
  email?: string;
}

export class ListUsersQuery {
  @ApiPropertyOptional({
    description: "Part of the name or email (case-insensitive).",
    maxLength: 100,
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ enum: USER_STATUS_FILTERS, enumName: "UserStatusFilter" })
  @IsOptional()
  @IsIn(USER_STATUS_FILTERS)
  status?: UserStatusFilter;

  @ApiPropertyOptional({ description: "`nextCursor` of the previous page.", format: "uuid" })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** The newest invitation of a user. */
export class UserInvitation {
  @ApiProperty({ format: "date-time" })
  sentAt!: string;

  @ApiProperty({ format: "date-time", description: "7 days after sending." })
  expiresAt!: string;

  @ApiProperty({
    type: "string",
    format: "date-time",
    nullable: true,
    description: "When the user set a password with it.",
  })
  acceptedAt!: string | null;
}

export class UserSummary {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty({
    enum: USER_STATUSES,
    enumName: "UserStatus",
    description: "`invited` until the user sets a password from the invitation.",
  })
  status!: UserStatus;

  @ApiProperty({ type: UserInvitation, nullable: true })
  invitation!: UserInvitation | null;

  @ApiProperty({ type: "string", format: "date-time", nullable: true })
  lastTrainedAt!: string | null;

  @ApiProperty({ format: "date-time" })
  createdAt!: string;
}

export class UserList {
  @ApiProperty({ type: [UserSummary], description: "Newest users first." })
  items!: UserSummary[];

  @ApiProperty({
    type: "string",
    nullable: true,
    description: "Pass as `cursor` for the next page.",
  })
  nextCursor!: string | null;

  @ApiProperty({ description: "Users matching the search and status filter." })
  matchCount!: number;

  @ApiProperty({ description: "All users." })
  totalCount!: number;
}

/** What the set-password page shows for a valid invitation. */
export class InvitationInfo {
  @ApiProperty()
  name!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty({ format: "date-time" })
  expiresAt!: string;
}

export class AcceptInvitationRequest {
  @ApiProperty({
    format: "password",
    description: "At least 10 characters and not a common password.",
    maxLength: MAX_PASSWORD_LENGTH,
  })
  @IsString()
  @MaxLength(MAX_PASSWORD_LENGTH)
  password!: string;
}
