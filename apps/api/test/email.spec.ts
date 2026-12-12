import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import type { INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";

import { ConfigModule } from "../src/config/config.module.js";
import { EmailModule } from "../src/email/email.module.js";
import { EmailService } from "../src/email/email.service.js";
import { WorkerModule } from "../src/worker.module.js";
import { testConfig } from "./test-config.js";

/** Mailpit's HTTP API (the local stack, or the CI service container). */
const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://localhost:8025";

interface MailpitMessage {
  ID: string;
  Subject: string;
  From: { Address: string; Name: string };
  To: { Address: string }[];
  Text: string;
  HTML: string;
}

async function waitForMail(to: string): Promise<MailpitMessage> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const res = await fetch(
      `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
    );
    const { messages } = (await res.json()) as { messages: { ID: string }[] };
    if (messages.length > 0) {
      const message = await fetch(`${MAILPIT_URL}/api/v1/message/${messages[0]!.ID}`);
      return (await message.json()) as MailpitMessage;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`No email to ${to} arrived in Mailpit`);
}

// Needs the local stack (`pnpm stack:up`): Redis for the queue, Mailpit for SMTP.
describe("Email (integration)", () => {
  const config = testConfig();
  let worker: INestApplicationContext;
  let api: INestApplicationContext;

  beforeAll(async () => {
    worker = await NestFactory.createApplicationContext(WorkerModule.forRoot(config), {
      logger: false,
    });
    await worker.init();
    // The API side: only configuration and the email queue.
    api = await NestFactory.createApplicationContext(
      {
        module: class EmailTestModule {},
        imports: [ConfigModule.forRoot(config), EmailModule],
      },
      { logger: false },
    );
    await api.init();
  });

  afterAll(async () => {
    await api.close();
    await worker.close();
  });

  it("queues an email that the worker sends through SMTP (Mailpit)", async () => {
    const to = `user-${randomUUID()}@test.example`;
    await api
      .get(EmailService)
      .send("invitation", to, { name: "Eva <Novak>", link: `https://account.test/invite/${to}` });

    const mail = await waitForMail(to);
    expect(mail.Subject).toBe("You're invited to Epic Adventure Agility");
    expect(mail.From.Address).toBe("no-reply@localhost");
    expect(mail.To.map((t) => t.Address)).toEqual([to]);
    expect(mail.Text).toContain("Hello Eva <Novak>,");
    expect(mail.Text).toContain(`https://account.test/invite/${to}`);
    expect(mail.HTML).toContain("Hello Eva &lt;Novak&gt;,");
  });
});
