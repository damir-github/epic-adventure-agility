import type { InvitationInfo } from "@eaa/api-contract";
import { useMutation, useQuery } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { useParams } from "react-router";

import { api, ApiError, call } from "../api";
import { Message } from "../auth/Message";
import { Icon } from "../components/Icon";

export const MIN_PASSWORD_LENGTH = 10;

const APP_STORE_URL = import.meta.env.VITE_APP_STORE_URL || "https://www.apple.com/app-store/";
const GOOGLE_PLAY_URL =
  import.meta.env.VITE_GOOGLE_PLAY_URL || "https://play.google.com/store/apps";

/** Codes of a link that cannot be used; anything else is shown as a general problem. */
const LINK_PROBLEMS: Record<string, { title: string; text: string }> = {
  INVITATION_EXPIRED: {
    title: "This link has expired",
    text: "Invitation links are valid for 7 days. Ask the school to send you a new one.",
  },
  INVITATION_REPLACED: {
    title: "This link was replaced",
    text: "The school sent you a newer invitation. Use the link in the most recent email.",
  },
  INVITATION_USED: {
    title: "Your password is already set",
    text: "This link was already used. Sign in in the app with your email and password.",
  },
  INVITATION_INVALID: {
    title: "This link does not work",
    text:
      "Check that you opened the complete link from your invitation email, or ask the school " +
      "to send you a new one.",
  },
};

/**
 * Set password from the invitation email (FR-AUTH-01, TS §6.1), opened on a phone. Mockup:
 * mobile §1 "Set password (from invitation)", plus the link problems and the done state.
 */
export function InvitationPage() {
  const token = useParams().token ?? "";
  const [done, setDone] = useState(false);

  const invitation = useQuery({
    queryKey: ["invitation", token],
    queryFn: () => call(api.GET("/v1/auth/invitations/{token}", { params: { path: { token } } })),
    retry: false,
    staleTime: Infinity,
  });

  if (done) return <PasswordSet email={invitation.data?.email} />;
  if (invitation.isPending) return <p className="muted">Checking your link…</p>;
  if (invitation.isError) return <LinkProblem error={invitation.error} />;
  return <SetPasswordForm token={token} info={invitation.data} onDone={() => setDone(true)} />;
}

function SetPasswordForm({
  token,
  info,
  onDone,
}: {
  token: string;
  info: InvitationInfo;
  onDone: () => void;
}) {
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [problem, setProblem] = useState<string>();

  const accept = useMutation({
    mutationFn: () =>
      call(
        api.POST("/v1/auth/invitations/{token}/accept", {
          params: { path: { token } },
          body: { password },
        }),
      ),
    onSuccess: onDone,
  });

  if (accept.error instanceof ApiError && accept.error.code in LINK_PROBLEMS) {
    return <LinkProblem error={accept.error} />;
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if ([...password].length < MIN_PASSWORD_LENGTH) {
      setProblem(`The password must have at least ${MIN_PASSWORD_LENGTH} characters.`);
    } else if (password !== repeat) {
      setProblem("The passwords do not match.");
    } else {
      setProblem(undefined);
      accept.mutate();
    }
  };

  const firstName = info.name.trim().split(/\s+/)[0];
  const error = problem ?? (accept.isError ? passwordErrorText(accept.error) : undefined);

  return (
    <form onSubmit={submit} noValidate aria-labelledby="set-password-title">
      <h1 id="set-password-title">Set your password</h1>
      <p style={{ margin: "0 0 20px" }}>
        Welcome, {firstName}. Choose a password for <b>{info.email}</b>.
      </p>
      {error && <Message text={error} />}
      <input type="email" autoComplete="username" value={info.email} readOnly hidden />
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
        <div>
          This invitation link is valid for 7 days. If it has expired, ask the school to send a new
          one.
        </div>
      </div>
      <button className="btn wide" disabled={accept.isPending}>
        {accept.isPending ? "Saving…" : "Set password and continue"}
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

function LinkProblem({ error }: { error: Error }) {
  const code = error instanceof ApiError ? error.code : "";
  const problem = LINK_PROBLEMS[code];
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
      {code === "INVITATION_USED" && <StoreLinks />}
    </>
  );
}

function PasswordSet({ email }: { email: string | undefined }) {
  return (
    <>
      <h1>Your password is set</h1>
      <p>
        Install the Epic Adventure Agility app and sign in with{" "}
        {email ? <b>{email}</b> : "your email"} and your new password.
      </p>
      <StoreLinks />
    </>
  );
}

function StoreLinks() {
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
