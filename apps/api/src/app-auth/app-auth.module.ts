import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";

import { EmailModule } from "../email/email.module.js";
import { TermsModule } from "../terms/terms.module.js";
import {
  AppAuthController,
  DevicesController,
  PasswordResetController,
} from "./app-auth.controller.js";
import { AppAuthGuard } from "./app-auth.guard.js";
import { AppAuthService } from "./app-auth.service.js";
import { AppTokens } from "./app-tokens.js";
import { AuthStatusCache } from "./auth-status.cache.js";
import { DevicesService } from "./devices.service.js";
import { PasswordService } from "./password.service.js";

/**
 * App sign-in, tokens and devices, and the guard of every `@AppAuth` route (TS §5.1, §6.2, §6.3).
 */
@Module({
  imports: [EmailModule, TermsModule],
  controllers: [AppAuthController, DevicesController, PasswordResetController],
  providers: [
    AppTokens,
    AppAuthService,
    DevicesService,
    AuthStatusCache,
    PasswordService,
    { provide: APP_GUARD, useClass: AppAuthGuard },
  ],
  exports: [AppTokens, DevicesService, AuthStatusCache],
})
export class AppAuthModule {}
