import { ApiProperty } from "@nestjs/swagger";

export const CHECK_STATUSES = ["up", "down"] as const;
export type CheckStatus = (typeof CHECK_STATUSES)[number];

/** Status of each dependency: `database` is PostgreSQL, `redis` is Redis. */
export class HealthChecks {
  @ApiProperty({ enum: CHECK_STATUSES, enumName: "CheckStatus" })
  database!: CheckStatus;

  @ApiProperty({ enum: CHECK_STATUSES, enumName: "CheckStatus" })
  redis!: CheckStatus;
}

export class HealthReport {
  @ApiProperty({ enum: ["ok", "error"], description: "`ok` only when every check is `up`." })
  status!: "ok" | "error";

  @ApiProperty({ type: HealthChecks })
  checks!: HealthChecks;
}
