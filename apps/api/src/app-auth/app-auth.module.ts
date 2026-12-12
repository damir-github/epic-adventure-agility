import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";

import { AppAuthController, DevicesController } from "./app-auth.controller.js";
import { AppAuthGuard } from "./app-auth.guard.js";
import { AppAuthService } from "./app-auth.service.js";
import { AppTokens } from "./app-tokens.js";
import { AuthStatusCache } from "./auth-status.cache.js";
import { DevicesService } from "./devices.service.js";

/** App sign-in, tokens and devices, and the guard of every `@AppAuth` route (TS §6.2, §6.3). */
@Module({
  controllers: [AppAuthController, DevicesController],
  providers: [
    AppTokens,
    AppAuthService,
    DevicesService,
    AuthStatusCache,
    { provide: APP_GUARD, useClass: AppAuthGuard },
  ],
  exports: [AppTokens, DevicesService, AuthStatusCache],
})
export class AppAuthModule {}
