import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@jest/globals";

import { EMAIL_TEMPLATE_NAMES, type EmailTemplates, renderEmail } from "./templates.js";

const SAMPLES: EmailTemplates = {
  invitation: { name: "Ana", link: "https://account.example/invite/tok123" },
  "invitation-resent": { name: "Ana", link: "https://account.example/invite/tok456" },
  "password-reset": { name: "Ana", link: "https://account.example/reset/tok789" },
  "password-changed": { name: "Ana" },
  "email-changed": { name: "Ana", oldEmail: "ana@old.example", newEmail: "ana@new.example" },
};

describe("email templates", () => {
  it.each(EMAIL_TEMPLATE_NAMES)("%s has subject, text and HTML files and renders", (name) => {
    const dir = fileURLToPath(new URL(`./templates/${name}/`, import.meta.url));
    for (const file of ["subject.txt", "body.txt", "body.html"]) {
      expect(existsSync(`${dir}${file}`)).toBe(true);
    }
    const message = renderEmail(name, "ana@example.com", SAMPLES[name] as never);
    expect(message.to).toBe("ana@example.com");
    expect(message.subject).toMatch(/Epic Adventure Agility/);
    expect(message.subject).not.toContain("\n");
    for (const part of [message.subject, message.text, message.html]) {
      expect(part).not.toMatch(/\{\{/);
    }
    expect(message.text).toContain("Hello Ana,");
    expect(message.html).toMatch(/^<!doctype html>/);
    expect(message.html).toContain("Hello Ana,");
    for (const value of Object.values(SAMPLES[name])) {
      expect(message.text).toContain(value);
    }
  });

  it("puts the links in the text and as a button in the HTML", () => {
    const message = renderEmail("invitation", "ana@example.com", SAMPLES.invitation);
    expect(message.text).toContain("https://account.example/invite/tok123");
    expect(message.html).toContain('<a href="https://account.example/invite/tok123"');
    expect(message.text).toMatch(/7 days/);
    expect(renderEmail("password-reset", "a@b.c", SAMPLES["password-reset"]).text).toMatch(
      /1 hour/,
    );
  });

  it("escapes values in the HTML part only", () => {
    const message = renderEmail("password-changed", "x@example.com", {
      name: `<script>alert("x")</script> & Co`,
    });
    expect(message.html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; Co");
    expect(message.html).not.toContain("<script>");
    expect(message.text).toContain(`<script>alert("x")</script> & Co`);
  });

  it("does not substitute placeholders found inside values", () => {
    const message = renderEmail("invitation", "x@example.com", { name: "{{link}}", link: "L" });
    expect(message.text).toContain("Hello {{link}},");
  });

  it("fails when a variable is missing", () => {
    expect(() => renderEmail("invitation", "x@example.com", { name: "Ana" } as never)).toThrow(
      'Email variable "link" has no value',
    );
  });
});
