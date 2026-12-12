// Creates an admin account (the first one, or any later one until M9-03 adds the admins page):
//   pnpm --filter @eaa/api admin:create --email nina@example.com --name "Nina Admin"
// Asks for the password without echoing it; with stdin not a terminal, reads it from the first
// line of stdin. Two-factor setup happens on the first sign-in.
import "reflect-metadata";

import { createInterface } from "node:readline";
import { parseArgs } from "node:util";

import { hashPassword, MIN_PASSWORD_LENGTH, passwordProblem } from "../common/passwords.js";
import { configOrExit } from "../bootstrap.js";
import { PrismaService } from "../database/prisma.service.js";

function fail(message: string): never {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

const { values } = parseArgs({
  options: { email: { type: "string" }, name: { type: "string" } },
  strict: true,
});
const email = values.email?.trim();
const name = values.name?.trim();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) {
  fail('Usage: pnpm --filter @eaa/api admin:create --email <email> --name "<name>"');
}

const config = configOrExit();
const prisma = new PrismaService(config);

try {
  if (await prisma.admin.findUnique({ where: { email } })) {
    fail(`An admin with the email ${email} already exists.`);
  }
  const password = await readPassword(`Password for ${email} (min. ${MIN_PASSWORD_LENGTH}): `);
  const problem = passwordProblem(password);
  if (problem === "PASSWORD_TOO_SHORT") {
    fail(`The password must have at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (problem === "PASSWORD_TOO_COMMON") {
    fail("This password is too common. Choose a less predictable one.");
  }
  if (process.stdin.isTTY && (await readPassword("Repeat the password: ")) !== password) {
    fail("The passwords do not match.");
  }
  const admin = await prisma.admin.create({
    data: { email, name, passwordHash: await hashPassword(password) },
  });
  process.stdout.write(
    `Admin ${admin.email} created. Sign in to the admin web app to set up two-factor ` +
      `authentication.\n`,
  );
} finally {
  await prisma.$disconnect();
}

/** Reads one line; on a terminal the typed characters are not shown. */
function readPassword(prompt: string): Promise<string> {
  const muted = process.stdin.isTTY;
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: muted });
  return new Promise((resolve) => {
    if (muted) {
      process.stdout.write(prompt);
      // readline echoes through _writeToOutput; swallow everything but the final newline.
      (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s) => {
        if (s.includes("\n") || s.includes("\r")) process.stdout.write("\n");
      };
    }
    rl.question("", (answer) => {
      rl.close();
      // Windows PowerShell starts piped input with a byte order mark; it is not part of it.
      resolve(answer.replace(/^\uFEFF/, ""));
    });
  });
}
