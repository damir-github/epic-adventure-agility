import { ApiProperty } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  MaxLength,
} from "class-validator";

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);

export const TERMS_KINDS = ["terms", "privacy"] as const;
export type TermsKind = (typeof TERMS_KINDS)[number];

/** A published version of the terms of use or the privacy policy (FR-AUTH-03). */
export class TermsVersionInfo {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({
    enum: TERMS_KINDS,
    enumName: "TermsKind",
    description: "`terms`: terms of use; `privacy`: privacy policy.",
  })
  kind!: TermsKind;

  @ApiProperty({ example: "2", description: "Shown to users." })
  version!: string;

  @ApiProperty({ example: "https://epic-adventure.example/terms/2", description: "The text." })
  url!: string;

  @ApiProperty({ format: "date-time" })
  publishedAt!: string;
}

/** A current version and whether this user has accepted it. */
export class UserTermsVersion extends TermsVersionInfo {
  @ApiProperty({ type: "string", format: "date-time", nullable: true })
  acceptedAt!: string | null;
}

export class PublishTermsVersionRequest {
  @ApiProperty({ enum: TERMS_KINDS, enumName: "TermsKind" })
  @IsIn(TERMS_KINDS)
  kind!: TermsKind;

  @ApiProperty({
    example: "2",
    minLength: 1,
    maxLength: 40,
    description: "Unique per kind; shown to users.",
  })
  @Transform(trim)
  @IsString()
  @Length(1, 40)
  version!: string;

  @ApiProperty({
    example: "https://epic-adventure.example/terms/2",
    maxLength: 2000,
    description: "HTTPS page with the text.",
  })
  @Transform(trim)
  @IsUrl({ protocols: ["https"], require_protocol: true })
  @MaxLength(2000)
  url!: string;
}

/** A version in the admin list. */
export class AdminTermsVersion extends TermsVersionInfo {
  @ApiProperty({ description: "The newest version of its kind; users must accept it." })
  current!: boolean;

  @ApiProperty({ example: 141, description: "Active users who have accepted this version." })
  acceptedCount!: number;
}

export class AdminTermsVersionList {
  @ApiProperty({ type: [AdminTermsVersion], description: "Newest first." })
  items!: AdminTermsVersion[];

  @ApiProperty({ example: 162, description: "All active users, for `acceptedCount`." })
  activeUserCount!: number;
}

export class AcceptTermsRequest {
  @ApiProperty({
    type: [String],
    format: "uuid",
    description:
      "IDs of the versions the user has read and accepted (from `pendingTerms` of `getMe`). " +
      "Accepting a version twice changes nothing.",
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUUID("all", { each: true })
  versionIds!: string[];
}
