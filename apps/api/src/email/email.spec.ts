import { describe, expect, it, jest } from "@jest/globals";
import { Logger } from "@nestjs/common";
import { type Job, type Queue, UnrecoverableError } from "bullmq";

import { EmailJob } from "../queue/queues.js";
import { EmailProcessor } from "./email.processor.js";
import { EMAIL_JOB_OPTIONS, type EmailJobData, EmailService } from "./email.service.js";
import { Mailer, type MailMessage } from "./mailer.js";

class FakeMailer extends Mailer {
  sent: MailMessage[] = [];
  failure: Error | undefined;
  send(message: MailMessage): Promise<void> {
    if (this.failure) return Promise.reject(this.failure);
    this.sent.push(message);
    return Promise.resolve();
  }
}

function job(data: Partial<EmailJobData> & Record<string, unknown>, name: string = EmailJob.Send) {
  return {
    id: "1",
    name,
    attemptsMade: 0,
    data: {
      template: "password-changed",
      to: "nina@example.com",
      variables: { name: "Nina" },
      ...data,
    },
  } as unknown as Job<EmailJobData>;
}

describe("EmailService", () => {
  it("queues email.send with exponential backoff and logs the address masked", async () => {
    const add = jest.fn((..._args: unknown[]) => Promise.resolve({ id: "42" }));
    const log = jest.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    const service = new EmailService({ add } as unknown as Queue<EmailJobData>);

    await service.send("password-changed", "nina.gregl@example.com", { name: "Nina" });

    expect(add).toHaveBeenCalledWith(
      EmailJob.Send,
      { template: "password-changed", to: "nina.gregl@example.com", variables: { name: "Nina" } },
      EMAIL_JOB_OPTIONS,
    );
    expect(EMAIL_JOB_OPTIONS).toMatchObject({
      attempts: 8,
      backoff: { type: "exponential", delay: 30_000 },
    });
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).toContain("n***@example.com");
    expect(logged).not.toContain("nina.gregl");
    log.mockRestore();
  });
});

describe("EmailProcessor", () => {
  const quiet = () => {
    for (const level of ["log", "warn", "error"] as const) {
      jest.spyOn(Logger.prototype, level).mockImplementation(() => undefined);
    }
  };

  it("renders and sends the email", async () => {
    quiet();
    const mailer = new FakeMailer();
    await new EmailProcessor(mailer).process(job({}));
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0]).toMatchObject({ to: "nina@example.com" });
    expect(mailer.sent[0]!.text).toContain("Hello Nina,");
  });

  it("rethrows a sending failure so the job is retried, without the address in the log", async () => {
    quiet();
    const warn = jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    const mailer = new FakeMailer();
    mailer.failure = Object.assign(new Error("Can't send mail to nina@example.com"), {
      code: "ECONNECTION",
    });
    const error = await new EmailProcessor(mailer).process(job({})).catch((e: unknown) => e);
    expect(error).toBe(mailer.failure);
    expect(error).not.toBeInstanceOf(UnrecoverableError);
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).toContain("ECONNECTION");
    expect(logged).not.toContain("nina@example.com");
  });

  it("fails at once (no retries) for an unknown template, missing variables or job name", async () => {
    quiet();
    const processor = new EmailProcessor(new FakeMailer());
    for (const broken of [
      job({ template: "nope" as never }),
      job({ variables: {} as never }),
      job({}, "email.other"),
    ]) {
      await expect(processor.process(broken)).rejects.toBeInstanceOf(UnrecoverableError);
    }
  });
});
