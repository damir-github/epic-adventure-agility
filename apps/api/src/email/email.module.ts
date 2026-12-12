import { Module } from "@nestjs/common";

import { QueueModule } from "../queue/queue.module.js";
import { EmailProcessor } from "./email.processor.js";
import { EmailService } from "./email.service.js";
import { Mailer, SmtpMailer } from "./mailer.js";

/** API side: queue emails with `EmailService.send` (TS §13). */
@Module({
  imports: [QueueModule],
  providers: [EmailService],
  exports: [EmailService],
})
export class EmailModule {}

/** Worker side: the `email.send` processor and the SMTP mailer. */
@Module({
  imports: [QueueModule],
  providers: [EmailProcessor, { provide: Mailer, useClass: SmtpMailer }],
})
export class EmailWorkerModule {}
