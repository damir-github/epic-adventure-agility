import { type DynamicModule, Module } from "@nestjs/common";

import { type AppConfig } from "./config/config.js";
import { ConfigModule } from "./config/config.module.js";
import { DatabaseModule } from "./database/database.module.js";
import { EmailWorkerModule } from "./email/email.module.js";
import { LoggingModule } from "./logging/logging.module.js";
import { QueueModule } from "./queue/queue.module.js";
import { SystemProcessor } from "./queue/system.processor.js";

/** The background worker: BullMQ processors, no HTTP server. */
@Module({})
export class WorkerModule {
  static forRoot(config: AppConfig): DynamicModule {
    return {
      module: WorkerModule,
      imports: [
        ConfigModule.forRoot(config),
        LoggingModule,
        DatabaseModule,
        QueueModule,
        EmailWorkerModule,
      ],
      providers: [SystemProcessor],
    };
  }
}
