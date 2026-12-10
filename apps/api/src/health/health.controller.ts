import { Controller, Get, Res } from "@nestjs/common";
import type { Response } from "express";

import { type HealthReport, HealthService } from "./health.service.js";

@Controller("health")
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /** 200 when the database and Redis respond, 503 otherwise; the body names what is down. */
  @Get()
  async get(@Res({ passthrough: true }) res: Response): Promise<HealthReport> {
    const report = await this.health.check();
    res.status(report.status === "ok" ? 200 : 503);
    return report;
  }
}
