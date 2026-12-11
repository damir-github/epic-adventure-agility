import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";

import { AdminAuthController, AdminSignInController } from "./admin-auth.controller.js";
import { AdminAuthService } from "./admin-auth.service.js";
import { AdminSessionGuard } from "./admin-session.guard.js";

/** Admin sign-in with TOTP and the session guard of every `AdminController` (TS §6.4). */
@Module({
  controllers: [AdminSignInController, AdminAuthController],
  providers: [AdminAuthService, { provide: APP_GUARD, useClass: AdminSessionGuard }],
  exports: [AdminAuthService],
})
export class AdminAuthModule {}
