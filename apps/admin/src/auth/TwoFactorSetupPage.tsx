import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Navigate, useNavigate } from "react-router";

import { api, call } from "../api";
import { CODE_LENGTH, CodeInput } from "../components/CodeInput";
import { AuthLayout } from "./AuthLayout";
import { useSignOut } from "./useSignOut";
import { Message } from "./Message";
import { pathForStep, SESSION_KEY, signInErrorText, useAdminSession } from "./session";

/**
 * Two-factor setup, required on the first sign-in (FR-ADM-AUTH-01). Mockup: admin §1
 * "Two-factor setup (first sign-in)".
 */
export function TwoFactorSetupPage() {
  const session = useAdminSession();
  if (session.isPending) return <AuthLayout />;
  if (session.data?.step !== "enrol") return <Navigate to={pathForStep(session.data)} replace />;
  return (
    <AuthLayout>
      <Setup />
    </AuthLayout>
  );
}

function Setup() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const signOut = useSignOut();
  const [code, setCode] = useState("");

  // Starting enrolment is idempotent: it shows the same secret until it is confirmed.
  const enrolment = useQuery({
    queryKey: ["totp-enrolment"],
    queryFn: () => call(api.POST("/v1/admin/auth/totp/enrolment")),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });

  const confirm = useMutation({
    mutationFn: () => call(api.POST("/v1/admin/auth/totp/enrolment/confirm", { body: { code } })),
    onSuccess: (info) => {
      queryClient.setQueryData(SESSION_KEY, info);
      void navigate("/dashboard", { replace: true });
    },
    onError: () => setCode(""),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (code.length === CODE_LENGTH) confirm.mutate();
  };

  return (
    <form className="card auth-card wide" onSubmit={submit} aria-labelledby="setup-title">
      <h2 id="setup-title" className="big">
        Set up two-factor authentication
      </h2>
      <p className="muted lead">
        Required for every admin. Use an authenticator app such as Google Authenticator, Microsoft
        Authenticator or 1Password.
      </p>
      {confirm.isError && <Message text={signInErrorText(confirm.error)} />}
      {enrolment.isError && <Message text={signInErrorText(enrolment.error)} />}
      <div className="row" style={{ gap: 28 }}>
        <div className="qr">
          {enrolment.data && (
            <img src={enrolment.data.qrCode} alt="QR code for your authenticator app" />
          )}
        </div>
        <div className="grow">
          <p style={{ margin: "0 0 8px" }}>
            <b>1.</b> Scan the QR code with your authenticator app.
          </p>
          <p className="s" style={{ margin: "0 0 16px" }}>
            Can’t scan? Enter this key:{" "}
            <code className="key" data-testid="totp-secret">
              {enrolment.data?.secret ?? "…"}
            </code>
          </p>
          <p style={{ margin: "0 0 8px" }}>
            <b>2.</b> Enter the 6-digit code it shows.
          </p>
          <CodeInput
            value={code}
            onChange={setCode}
            label="6-digit code"
            disabled={!enrolment.data}
          />
        </div>
      </div>
      <div className="auth-actions">
        <button type="button" className="btn line" onClick={() => signOut.mutate()}>
          Sign out
        </button>
        <button className="btn" disabled={confirm.isPending || code.length !== CODE_LENGTH}>
          {confirm.isPending ? "Checking…" : "Verify and continue"}
        </button>
      </div>
    </form>
  );
}
