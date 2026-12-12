import { type DynamicModule, Module, type Type } from "@nestjs/common";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";

import { AdminAuthModule } from "./admin-auth/admin-auth.module.js";
import { AppAuthModule } from "./app-auth/app-auth.module.js";
import { ContentModule } from "./content/content.module.js";
import { AllExceptionsFilter } from "./common/all-exceptions.filter.js";
import { AppVersionGuard } from "./common/app-version.guard.js";
import { type AppConfig } from "./config/config.js";
import { ConfigModule } from "./config/config.module.js";
import { DatabaseModule } from "./database/database.module.js";
import { HealthModule } from "./health/health.module.js";
import { LoggingModule } from "./logging/logging.module.js";
import { MeModule } from "./me/me.module.js";
import { RedisModule } from "./redis/redis.module.js";
import { StorageModule } from "./storage/storage.module.js";
import { TermsModule } from "./terms/terms.module.js";
import { UsersModule } from "./users/users.module.js";

/** The HTTP API. */
@Module({})
export class AppModule {
  /** `extra`: additional modules, e.g. probe controllers in integration tests. */
  static forRoot(config: AppConfig, extra: Type[] = []): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot(config),
        LoggingModule,
        DatabaseModule,
        RedisModule,
        StorageModule,
        HealthModule,
        AdminAuthModule,
        AppAuthModule,
        UsersModule,
        ContentModule,
        TermsModule,
        MeModule,
        ...extra,
      ],
      providers: [
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
        { provide: APP_GUARD, useClass: AppVersionGuard },
      ],
    };
  }
}
