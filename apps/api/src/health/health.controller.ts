import { Controller, Get, Res } from "@nestjs/common";
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from "@nestjs/swagger";
import type { Response } from "express";

import { HealthReport } from "./health.dto.js";
import { HealthService } from "./health.service.js";

@ApiTags("system")
@Controller("health")
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /** 200 when the database and Redis respond, 503 otherwise; the body names what is down. */
  @Get()
  @ApiOperation({ operationId: "getHealth", summary: "Database and Redis status" })
  @ApiOkResponse({ type: HealthReport, description: "Everything is up." })
  @ApiServiceUnavailableResponse({ type: HealthReport, description: "A dependency is down." })
  async get(@Res({ passthrough: true }) res: Response): Promise<HealthReport> {
    const report = await this.health.check();
    res.status(report.status === "ok" ? 200 : 503);
    return report;
  }
}
