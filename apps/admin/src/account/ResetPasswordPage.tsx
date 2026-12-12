import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router";

import { api, ApiError, call } from "../api";
import { LinkProblem, type LinkProblemText, NewPasswordForm } from "./NewPasswordForm";

/** Codes of a link that cannot be used; anything else is shown as a general problem. */
const LINK_PROBLEMS: Record<string, LinkProblemText> = {
  RESET_LINK_EXPIRED: {
    title: "This link has expired",
    text:
      "Reset links are valid for 1 hour. Ask for a new one in the app with “Forgot password?” " +
      "on the sign-in screen.",
  },
  RESET_LINK_USED: {
    title: "This link was already used",
    text:
      "Your password was already reset with this link. Sign in in the app with your new " +
      "password, or ask for a new link with “Forgot password?”.",
  },
  RESET_LINK_INVALID: {
    title: "This link does not work",
    text:
      "Check that you opened the complete link from your email, or ask for a new one in the app " +
      "with “Forgot password?”.",
  },
};

/**
 * Choose a new password from the reset email (FR-AUTH-02, FR-AUTH-08, TS §6.1). Mockup: mobile §1
 * "Set password", the same screen as the invitation with reset texts.
 */
export function ResetPasswordPage() {
  const token = useParams().token ?? "";
  const [done, setDone] = useState(false);

  const reset = useQuery({
    queryKey: ["password-reset", token],
    queryFn: () =>
      call(api.GET("/v1/auth/password/reset/{token}", { params: { path: { token } } })),
    retry: false,
    staleTime: Infinity,
  });

  const save = useMutation({
    mutationFn: (password: string) =>
      call(api.POST("/v1/auth/password/reset", { body: { token, password } })),
    onSuccess: () => setDone(true),
  });

  if (done) {
    return (
      <>
        <h1>Your password is changed</h1>
        <p>
          You were signed out on all your devices. Sign in in the app with{" "}
          {reset.data ? <b>{reset.data.email}</b> : "your email"} and your new password.
        </p>
      </>
    );
  }
  if (reset.isPending) return <p className="muted">Checking your link…</p>;
  if (reset.isError) return <LinkProblem error={reset.error} problems={LINK_PROBLEMS} />;
  if (save.error instanceof ApiError && save.error.code in LINK_PROBLEMS) {
    return <LinkProblem error={save.error} problems={LINK_PROBLEMS} />;
  }

  return (
    <NewPasswordForm
      title="Reset your password"
      intro={
        <>
          Choose a new password for <b>{reset.data.email}</b>.
        </>
      }
      email={reset.data.email}
      info="This link is valid for 1 hour. After the reset you are signed out on all your devices."
      submitLabel="Set new password"
      pending={save.isPending}
      error={save.error}
      onSubmit={(password) => save.mutate(password)}
    />
  );
}
