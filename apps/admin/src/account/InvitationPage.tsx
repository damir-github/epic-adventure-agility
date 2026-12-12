import type { InvitationInfo } from "@eaa/api-contract";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router";

import { api, ApiError, call } from "../api";
import { LinkProblem, type LinkProblemText, NewPasswordForm, StoreLinks } from "./NewPasswordForm";

/** Codes of a link that cannot be used; anything else is shown as a general problem. */
const LINK_PROBLEMS: Record<string, LinkProblemText> = {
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
  if (invitation.isError) return <InvitationProblem error={invitation.error} />;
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
  const accept = useMutation({
    mutationFn: (password: string) =>
      call(
        api.POST("/v1/auth/invitations/{token}/accept", {
          params: { path: { token } },
          body: { password },
        }),
      ),
    onSuccess: onDone,
  });

  if (accept.error instanceof ApiError && accept.error.code in LINK_PROBLEMS) {
    return <InvitationProblem error={accept.error} />;
  }

  const firstName = info.name.trim().split(/\s+/)[0];
  return (
    <NewPasswordForm
      title="Set your password"
      intro={
        <>
          Welcome, {firstName}. Choose a password for <b>{info.email}</b>.
        </>
      }
      email={info.email}
      info="This invitation link is valid for 7 days. If it has expired, ask the school to send a new one."
      submitLabel="Set password and continue"
      pending={accept.isPending}
      error={accept.error}
      onSubmit={(password) => accept.mutate(password)}
    />
  );
}

function InvitationProblem({ error }: { error: Error }) {
  return (
    <LinkProblem error={error} problems={LINK_PROBLEMS}>
      {error instanceof ApiError && error.code === "INVITATION_USED" && <StoreLinks />}
    </LinkProblem>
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
