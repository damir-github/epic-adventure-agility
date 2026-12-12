import { ApiProperty } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import {
  IsEmail,
  IsIn,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateNested,
} from "class-validator";

import { MAX_PASSWORD_LENGTH } from "../common/passwords.js";

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);

export const PLATFORMS = ["ios", "android"] as const;
export type Platform = (typeof PLATFORMS)[number];

export class DeviceRegistration {
  @ApiProperty({
    description:
      "Stable ID of the app install on this phone (iOS: UUID in the Keychain; Android: " +
      "`ANDROID_ID`). Signing in again with the same ID keeps the device's place. Only a hash " +
      "is stored.",
    minLength: 8,
    maxLength: 200,
  })
  @IsString()
  @Length(8, 200)
  installId!: string;

  @ApiProperty({ enum: PLATFORMS, enumName: "Platform" })
  @IsIn(PLATFORMS)
  platform!: Platform;

  @ApiProperty({
    description: "Device model shown in the device list.",
    example: "iPhone 15",
    maxLength: 100,
  })
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  model!: string;

  @ApiProperty({ example: "18.1", maxLength: 50 })
  @Transform(trim)
  @IsString()
  @Length(1, 50)
  osVersion!: string;

  @ApiProperty({ example: "1.0.0", pattern: "^\\d+\\.\\d+\\.\\d+$" })
  @Matches(/^\d{1,5}\.\d{1,5}\.\d{1,5}$/, { message: "appVersion must be a version like 1.2.3" })
  appVersion!: string;
}

export class AppLoginRequest {
  @ApiProperty({ example: "ana.handler@example.com", maxLength: 254 })
  @Transform(trim)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ format: "password", maxLength: MAX_PASSWORD_LENGTH })
  @IsString()
  @MaxLength(MAX_PASSWORD_LENGTH)
  password!: string;

  @ApiProperty({ type: DeviceRegistration })
  @ValidateNested()
  @Type(() => DeviceRegistration)
  device!: DeviceRegistration;
}

export class RefreshRequest {
  @ApiProperty({ description: "The refresh token of the last sign-in or refresh." })
  @IsString()
  @MaxLength(100)
  refreshToken!: string;
}

export class AuthTokens {
  @ApiProperty({
    description: "EdDSA JWT for `Authorization: Bearer`; valid 15 minutes.",
  })
  accessToken!: string;

  @ApiProperty({ format: "date-time" })
  accessTokenExpiresAt!: string;

  @ApiProperty({
    description:
      "Opaque token for `refreshAuth`. Every refresh returns a new one; the old one stops " +
      "working, and using it again signs the device out.",
  })
  refreshToken!: string;

  @ApiProperty({ format: "uuid", description: "This device." })
  deviceId!: string;
}

export class DeviceInfo {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({ enum: PLATFORMS, enumName: "Platform" })
  platform!: Platform;

  @ApiProperty({ example: "iPhone 15" })
  model!: string;

  @ApiProperty({ example: "18.1" })
  osVersion!: string;

  @ApiProperty({ example: "1.0.0" })
  appVersion!: string;

  @ApiProperty({
    format: "date-time",
    description: "Last use; updated at most every 10 minutes.",
  })
  lastSeenAt!: string;

  @ApiProperty({ format: "date-time" })
  signedInAt!: string;

  @ApiProperty({ description: "The device making this request." })
  current!: boolean;
}

export class DeviceList {
  @ApiProperty({ type: [DeviceInfo], description: "Signed-in devices, most recently used first." })
  items!: DeviceInfo[];

  @ApiProperty({ example: 3, description: "How many devices may be signed in at a time." })
  limit!: number;
}

export class DeviceLimitDetails {
  @ApiProperty({ type: [DeviceInfo], description: "The signed-in devices (`current` is false)." })
  devices!: DeviceInfo[];

  @ApiProperty({
    description:
      "Short-lived token for `Authorization: Bearer` on `listDevices` and `signOutDevice` only. " +
      "Sign one device out with it, then sign in again.",
  })
  loginTicket!: string;

  @ApiProperty({ format: "date-time" })
  loginTicketExpiresAt!: string;
}

/** `ErrorDetail` of `DEVICE_LIMIT_REACHED`, with typed `details`. */
export class DeviceLimitErrorDetail {
  @ApiProperty({ example: "DEVICE_LIMIT_REACHED" })
  code!: string;

  @ApiProperty({ description: "English message for logs and developers; not shown to users." })
  message!: string;

  @ApiProperty({ type: DeviceLimitDetails })
  details!: DeviceLimitDetails;
}

/** The body of `409 DEVICE_LIMIT_REACHED`: an `ErrorBody` with typed details. */
export class DeviceLimitErrorBody {
  @ApiProperty({ type: DeviceLimitErrorDetail })
  error!: DeviceLimitErrorDetail;
}

export class ForgotPasswordRequest {
  @ApiProperty({ example: "ana.handler@example.com", maxLength: 254 })
  @Transform(trim)
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

export class ChangePasswordRequest {
  @ApiProperty({ format: "password", maxLength: MAX_PASSWORD_LENGTH })
  @IsString()
  @MaxLength(MAX_PASSWORD_LENGTH)
  currentPassword!: string;

  @ApiProperty({
    format: "password",
    description: "At least 10 characters and not a common password.",
    maxLength: MAX_PASSWORD_LENGTH,
  })
  @IsString()
  @MaxLength(MAX_PASSWORD_LENGTH)
  newPassword!: string;
}

/** What the reset page shows for a valid link. */
export class PasswordResetInfo {
  @ApiProperty()
  email!: string;

  @ApiProperty({ format: "date-time", description: "1 hour after the request." })
  expiresAt!: string;
}

export class ResetPasswordRequest {
  @ApiProperty({ description: "The token from the reset link." })
  @IsString()
  @MaxLength(100)
  token!: string;

  @ApiProperty({
    format: "password",
    description: "At least 10 characters and not a common password.",
    maxLength: MAX_PASSWORD_LENGTH,
  })
  @IsString()
  @MaxLength(MAX_PASSWORD_LENGTH)
  password!: string;
}
