import type { ReactNode } from "react";

/** Centered card on the page background, without the admin sidebar (sign-in, two-factor setup). */
export function AuthLayout({ children }: { children?: ReactNode }) {
  return <main className="auth">{children}</main>;
}
