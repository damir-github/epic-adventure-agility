import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsString, Matches, MaxLength } from "class-validator";

export class AdminLoginRequest {
  @ApiProperty({ example: "nina@epic-adventure.example", maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ format: "password", maxLength: 1024 })
  @IsString()
  @MaxLength(1024)
  password!: string;
}

export class AdminTotpCodeRequest {
  @ApiProperty({ description: "6-digit code from the authenticator app.", pattern: "^\\d{6}$" })
  @Matches(/^\d{6}$/, { message: "code must be 6 digits" })
  code!: string;
}

export const ADMIN_SIGN_IN_STEPS = ["enrol", "totp", "done"] as const;
export type AdminSignInStep = (typeof ADMIN_SIGN_IN_STEPS)[number];

export class AdminProfile {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty()
  name!: string;
}

export class AdminSessionInfo {
  @ApiProperty({
    enum: ADMIN_SIGN_IN_STEPS,
    enumName: "AdminSignInStep",
    description:
      "`enrol`: two-factor setup is required (first sign-in). `totp`: the authenticator code is " +
      "required. `done`: signed in.",
  })
  step!: AdminSignInStep;

  @ApiProperty({ type: AdminProfile })
  admin!: AdminProfile;
}

export class AdminTotpEnrolment {
  @ApiProperty({
    description: "Base32 secret in groups of four, for manual entry.",
    example: "JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP",
  })
  secret!: string;

  @ApiProperty({ description: "The `otpauth://totp/…` URI encoded in the QR code." })
  otpauthUri!: string;

  @ApiProperty({ description: "The QR code as a PNG data URL (`data:image/png;base64,…`)." })
  qrCode!: string;
}
