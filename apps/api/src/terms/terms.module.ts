import { Module } from "@nestjs/common";

import { AdminTermsController } from "./admin-terms.controller.js";
import { TermsService } from "./terms.service.js";

/** Terms and privacy versions and their acceptance (FR-AUTH-03). */
@Module({
  controllers: [AdminTermsController],
  providers: [TermsService],
  exports: [TermsService],
})
export class TermsModule {}
