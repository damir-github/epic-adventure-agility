import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { type Job, UnrecoverableError } from "bullmq";

import { EMAIL_QUEUE, EmailJob } from "../queue/queues.js";
import type { EmailJobData } from "./email.service.js";
import { Mailer, type MailMessage } from "./mailer.js";
import { maskEmail } from "./mask-email.js";
import { isEmailTemplateName, renderEmail } from "./templates.js";

/** Worker side of `email.send`: renders the template and sends it through the `Mailer`. */
@Processor(EMAIL_QUEUE)
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(private readonly mailer: Mailer) {
    super();
  }

  async process(job: Job<EmailJobData>): Promise<void> {
    if (job.name !== EmailJob.Send) throw new UnrecoverableError(`Unknown job ${job.name}`);
    const { template, to, variables } = job.data;
    const log = { jobId: job.id, template, to: maskEmail(to), attempt: job.attemptsMade + 1 };

    let message: MailMessage;
    try {
      if (!isEmailTemplateName(template)) throw new Error(`Unknown template ${String(template)}`);
      message = renderEmail(template, to, variables);
    } catch (error) {
      // A broken job never succeeds: fail it at once instead of retrying.
      this.logger.error({ ...log, error: String(error) }, "Email not rendered");
      throw new UnrecoverableError(String(error));
    }

    try {
      await this.mailer.send(message);
    } catch (error) {
      // Thrown again so BullMQ retries with backoff. The error text can contain the address.
      this.logger.warn({ ...log, error: errorName(error) }, "Email not sent; will retry");
      throw error;
    }
    this.logger.log(log, "Email sent");
  }
}

function errorName(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) return String(error.code);
  return error instanceof Error ? error.name : "Error";
}
