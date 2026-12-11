import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import nodemailer, { type Transporter } from "nodemailer";

import { AppConfig } from "../config/config.js";

/** A rendered email, ready to send. */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/**
 * Sends one email (TS §13). Injected by class, so the provider can change (SMTP today, an HTTP
 * API later) and tests can replace it.
 */
export abstract class Mailer {
  /** Resolves once the server accepted the message; rejects on any failure (retried by the job). */
  abstract send(message: MailMessage): Promise<void>;
}

/** SMTP implementation: Mailpit locally, the email provider's SMTP server when deployed. */
@Injectable()
export class SmtpMailer extends Mailer implements OnModuleDestroy {
  private readonly transport: Transporter;

  constructor(private readonly config: AppConfig) {
    super();
    const { host, port, secure, user, password } = config.smtp;
    this.transport = nodemailer.createTransport({
      host,
      port,
      secure,
      ...(user && { auth: { user, pass: password ?? "" } }),
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }

  async send(message: MailMessage): Promise<void> {
    await this.transport.sendMail({ from: this.config.mailFrom, ...message });
  }

  onModuleDestroy(): void {
    this.transport.close();
  }
}
