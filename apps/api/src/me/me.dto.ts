import { ApiProperty } from "@nestjs/swagger";

import { DeviceList } from "../app-auth/app-auth.dto.js";
import { TermsVersionInfo, UserTermsVersion } from "../terms/terms.dto.js";
import { USER_STATUSES, type UserStatus } from "../users/users.dto.js";

/** The signed-in user, read on every app start (TS §3, FR-AUTH-03, FR-SET-01). */
export class Me {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({ example: "Eva Novak" })
  name!: string;

  @ApiProperty({ example: "eva.novak@example.com" })
  email!: string;

  @ApiProperty({ enum: USER_STATUSES, enumName: "UserStatus" })
  status!: UserStatus;

  @ApiProperty({ type: DeviceList })
  devices!: DeviceList;

  @ApiProperty({
    type: [UserTermsVersion],
    description: "Current terms of use and privacy policy (for Settings), with the acceptance.",
  })
  terms!: UserTermsVersion[];

  @ApiProperty({
    type: [TermsVersionInfo],
    description:
      "Current versions the user has not accepted yet. While this is not empty, most app " +
      "routes answer `403 TERMS_NOT_ACCEPTED`: show them and call `acceptTerms`.",
  })
  pendingTerms!: TermsVersionInfo[];
}
