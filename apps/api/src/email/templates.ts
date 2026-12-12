import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import type { MailMessage } from "./mailer.js";

/**
 * The email templates of TS §13 and their variables. The texts live in `templates/<name>/`
 * (`subject.txt`, `body.txt`, `body.html`; HTML inside `templates/layout.html`), not in code.
 * Placeholders are `{{variable}}`; values are HTML-escaped in the HTML part.
 */
export interface EmailTemplates {
  /** Set-password link, valid 7 days (FR-AUTH-01). */
  invitation: { name: string; link: string };
  /** New set-password link; older ones stop working (FR-ADM-USER-02). */
  "invitation-resent": { name: string; link: string };
  /** Reset link, valid 1 hour (FR-AUTH-02). */
  "password-reset": { name: string; link: string };
  /** Notice after a reset or change (FR-AUTH-08). */
  "password-changed": { name: string };
  /** Sent to the old and the new address (FR-ADM-USER-07). */
  "email-changed": { name: string; oldEmail: string; newEmail: string };
}

export type EmailTemplateName = keyof EmailTemplates;

export const EMAIL_TEMPLATE_NAMES = [
  "invitation",
  "invitation-resent",
  "password-reset",
  "password-changed",
  "email-changed",
] as const satisfies readonly EmailTemplateName[];

const TEMPLATE_DIR = fileURLToPath(new URL("./templates/", import.meta.url));

interface TemplateFiles {
  subject: string;
  text: string;
  html: string;
}

const cache = new Map<string, TemplateFiles>();
let layout: string | undefined;

function read(path: string): string {
  return readFileSync(`${TEMPLATE_DIR}${path}`, "utf8").replace(/\r\n/g, "\n");
}

function files(name: EmailTemplateName): TemplateFiles {
  let found = cache.get(name);
  if (!found) {
    found = {
      subject: read(`${name}/subject.txt`).trim(),
      text: read(`${name}/body.txt`),
      html: read(`${name}/body.html`),
    };
    cache.set(name, found);
  }
  return found;
}

export function isEmailTemplateName(name: string): name is EmailTemplateName {
  return (EMAIL_TEMPLATE_NAMES as readonly string[]).includes(name);
}

/** Renders a template to subject, plain text and HTML. Throws if a variable has no value. */
export function renderEmail<T extends EmailTemplateName>(
  name: T,
  to: string,
  variables: EmailTemplates[T],
): MailMessage {
  const values = variables as unknown as Record<string, unknown>;
  const { subject: subjectTemplate, text, html } = files(name);
  const subject = fill(subjectTemplate, values, (v) => v);
  layout ??= read("layout.html");
  const body = fill(html, values, escapeHtml);
  return {
    to,
    subject,
    text: fill(text, values, (v) => v),
    // Layout values are already HTML: the escaped subject and the rendered body.
    html: fill(layout, { subject: escapeHtml(subject), content: body }, (v) => v),
  };
}

function fill(
  template: string,
  values: Record<string, unknown>,
  encode: (value: string) => string,
): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_match, key: string) => {
    const value = values[key];
    if (typeof value !== "string") throw new Error(`Email variable "${key}" has no value`);
    return encode(value);
  });
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
