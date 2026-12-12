import { InjectQueue } from "@nestjs/bullmq";
import { Injectable, Logger } from "@nestjs/common";
import type { JobsOptions, Queue } from "bullmq";

import { EMAIL_QUEUE, EmailJob } from "../queue/queues.js";
import { maskEmail } from "./mask-email.js";
import type { EmailTemplateName, EmailTemplates } from "./templates.js";

/** Data of an `email.send` job: rendered by the worker when it runs. */
export interface EmailJobData<T extends EmailTemplateName = EmailTemplateName> {
  template: T;
  to: string;
  variables: EmailTemplates[T];
}

/**
 * Retries with exponential backoff (TS §12): 30 s, 1 min, 2 min, … for 8 attempts (about two
 * hours in all). Finished jobs are removed, as their data holds links with tokens; failed ones
 * stay a week for inspection.
 */
export const EMAIL_JOB_OPTIONS: JobsOptions = {
  attempts: 8,
  backoff: { type: "exponential", delay: 30_000 },
  removeOnComplete: true,
  removeOnFail: { age: 7 * 24 * 60 * 60 },
};

/** Queues transactional emails; the worker renders and sends them (`EmailProcessor`). */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(@InjectQueue(EMAIL_QUEUE) private readonly queue: Queue<EmailJobData>) {}

  async send<T extends EmailTemplateName>(
    template: T,
    to: string,
    variables: EmailTemplates[T],
  ): Promise<void> {
    const job = await this.queue.add(EmailJob.Send, { template, to, variables }, EMAIL_JOB_OPTIONS);
    this.logger.log({ jobId: job.id, template, to: maskEmail(to) }, "Email queued");
  }
}
