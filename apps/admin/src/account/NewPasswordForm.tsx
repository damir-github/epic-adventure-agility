import { type FormEvent, type ReactNode, useState } from "react";

import { ApiError } from "../api";
import { Message } from "../auth/Message";
import { Icon } from "../components/Icon";

export const MIN_PASSWORD_LENGTH = 10;

const APP_STORE_URL = import.meta.env.VITE_APP_STORE_URL || "https://www.apple.com/app-store/";
const GOOGLE_PLAY_URL =
  import.meta.env.VITE_GOOGLE_PLAY_URL || "https://play.google.com/store/apps";

/** A page heading and text for a link that cannot be used. */
export interface LinkProblemText {
  title: string;
  text: string;
}

/**
 * The form of the account pages: new password twice, checked here for length and repetition
 * before `onSubmit` (mockup: mobile §1 "Set password"). Used by the invitation and reset pages.
 */
export function NewPasswordForm({
  title,
  intro,
  email,
  info,
  submitLabel,
  pending,
  error,
  onSubmit,
}: {
  title: string;
  intro: ReactNode;
  email: string;
  info: string;
  submitLabel: string;
  pending: boolean;
  /** The failed request, shown as a message. */
  error: Error | null;
  onSubmit: (password: string) => void;
}) {
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [problem, setProblem] = useState<string>();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if ([...password].length < MIN_PASSWORD_LENGTH) {
      setProblem(`The password must have at least ${MIN_PASSWORD_LENGTH} characters.`);
    } else if (password !== repeat) {
      setProblem("The passwords do not match.");
    } else {
      setProblem(undefined);
      onSubmit(password);
    }
  };

  const message = problem ?? (error ? passwordErrorText(error) : undefined);

  return (
    <form onSubmit={submit} noValidate aria-labelledby="new-password-title">
      <h1 id="new-password-title">{title}</h1>
      <p style={{ margin: "0 0 20px" }}>{intro}</p>
      {message && <Message text={message} />}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <div className="field">
        <label htmlFor="new-password">New password</label>
        <input
          id="new-password"
          className="input"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
        />
      </div>
      <div className="field">
        <label htmlFor="repeat-password">Repeat password</label>
        <input
          id="repeat-password"
          className="input"
          type="password"
          autoComplete="new-password"
          value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
        />
      </div>
      <p className="muted s hint">At least {MIN_PASSWORD_LENGTH} characters.</p>
      <div className="infobox" style={{ marginBottom: 24 }}>
        <Icon name="info" />
        <div>{info}</div>
      </div>
      <button className="btn wide" disabled={pending}>
        {pending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}

function passwordErrorText(error: Error): string {
  if (error instanceof ApiError) {
    if (error.code === "PASSWORD_TOO_SHORT") {
      return `The password must have at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    if (error.code === "PASSWORD_TOO_COMMON") {
      return "This password is too common and easy to guess. Choose a different one.";
    }
    if (error.code === "NETWORK_ERROR") {
      return "Could not reach the server. Check your connection and try again.";
    }
  }
  return "Something went wrong. Please try again.";
}

/** Explains a link that cannot be used; `problems` maps error codes to texts. */
export function LinkProblem({
  error,
  problems,
  children,
}: {
  error: Error;
  problems: Record<string, LinkProblemText>;
  /** Shown under the text, e.g. the store links. */
  children?: ReactNode;
}) {
  const code = error instanceof ApiError ? error.code : "";
  const problem = problems[code];
  if (!problem) {
    return (
      <>
        <h1>Something went wrong</h1>
        <p className="muted">
          {code === "NETWORK_ERROR"
            ? "Could not reach the server. Check your connection and reload the page."
            : "Please reload the page. If it keeps happening, contact the school."}
        </p>
      </>
    );
  }
  return (
    <>
      <h1>{problem.title}</h1>
      <p className="muted">{problem.text}</p>
      {children}
    </>
  );
}

export function StoreLinks() {
  return (
    <div className="stores">
      <a className="btn wide" href={APP_STORE_URL}>
        Download on the App Store
      </a>
      <a className="btn wide line" href={GOOGLE_PLAY_URL}>
        Get it on Google Play
      </a>
    </div>
  );
}
