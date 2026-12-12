/** Mailpit's HTTP API (the local stack, or the CI service container). */
const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://localhost:8025";

export interface MailpitMessage {
  ID: string;
  Subject: string;
  From: { Address: string; Name: string };
  To: { Address: string }[];
  Text: string;
  HTML: string;
}

/** Waits for the newest email to `to` (optionally with this exact subject) and returns it. */
export async function waitForMail(to: string, subject?: string): Promise<MailpitMessage> {
  const query = subject ? `to:"${to}" subject:"${subject}"` : `to:"${to}"`;
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(query)}`);
    const { messages } = (await res.json()) as { messages: { ID: string }[] };
    if (messages.length > 0) {
      const message = await fetch(`${MAILPIT_URL}/api/v1/message/${messages[0]!.ID}`);
      return (await message.json()) as MailpitMessage;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`No email to ${to} arrived in Mailpit (${query})`);
}
