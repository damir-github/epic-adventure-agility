/**
 * Masks an email address for logs (TS §14): first letter of the local part and the domain stay,
 * e.g. `n***@example.com`. Anything that is not an email address is fully masked.
 */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1 || at === email.length - 1) return "***";
  return `${email[0]}***${email.slice(at)}`;
}
