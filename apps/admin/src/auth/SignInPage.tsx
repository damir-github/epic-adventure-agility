import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";

import { api, ApiError, call } from "../api";
import { CODE_LENGTH, CodeInput } from "../components/CodeInput";
import { Icon } from "../components/Icon";
import { AuthLayout } from "./AuthLayout";
import { Message } from "./Message";
import { pathForStep, SESSION_KEY, signInErrorText, useAdminSession } from "./session";

/**
 * Admin sign-in (FR-ADM-AUTH-01): email and password, then the authenticator code. Mockup:
 * admin §1 "Sign in and two-factor code" (the two cards are the two steps).
 */
export function SignInPage() {
  const session = useAdminSession();

  if (session.isPending) return <AuthLayout />;
  const step = session.data?.step;
  if (step === "done" || step === "enrol")
    return <Navigate to={pathForStep(session.data)} replace />;
  return <AuthLayout>{step === "totp" ? <CodeStep /> : <PasswordStep />}</AuthLayout>;
}

function PasswordStep() {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const location = useLocation();
  const notice = (location.state as { notice?: string } | null)?.notice;

  const login = useMutation({
    mutationFn: () => call(api.POST("/v1/admin/auth/login", { body: { email, password } })),
    onSuccess: (info) => queryClient.setQueryData(SESSION_KEY, info),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate();
  };

  return (
    <form className="card auth-card" onSubmit={submit} aria-labelledby="sign-in-title">
      <div className="brand auth-brand">
        <div className="lg">
          <Icon name="paw" />
        </div>
        <h1 id="sign-in-title">
          Epic Adventure Agility
          <br />
          Admin
        </h1>
      </div>
      {notice && !login.isError && <Message text={notice} />}
      {login.isError && <Message text={signInErrorText(login.error)} />}
      <div className="field">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          className="input"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoFocus
        />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input
          id="password"
          className="input"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
      <button className="btn wide" style={{ marginTop: 8 }} disabled={login.isPending}>
        {login.isPending ? "Checking…" : "Continue"}
      </button>
      <p className="s" style={{ margin: "14px 0 0", textAlign: "center" }}>
        Forgot your password? Ask another admin to help you.
      </p>
    </form>
  );
}

function CodeStep() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [code, setCode] = useState("");

  const verify = useMutation({
    mutationFn: () => call(api.POST("/v1/admin/auth/totp", { body: { code } })),
    onSuccess: (info) => {
      queryClient.setQueryData(SESSION_KEY, info);
      void navigate("/dashboard", { replace: true });
    },
    onError: (error) => {
      setCode("");
      if (error instanceof ApiError && error.code === "TOTP_ATTEMPTS_EXCEEDED") {
        queryClient.setQueryData(SESSION_KEY, null);
        void navigate("/sign-in", { replace: true, state: { notice: signInErrorText(error) } });
      }
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (code.length === CODE_LENGTH) verify.mutate();
  };

  return (
    <form className="card auth-card" onSubmit={submit} aria-labelledby="code-title">
      <div className="icobox">
        <Icon name="lock" size="lg" />
      </div>
      <h2 id="code-title">Two-factor code</h2>
      <p className="muted lead">Enter the 6-digit code from your authenticator app.</p>
      {verify.isError && <Message text={signInErrorText(verify.error)} />}
      <CodeInput value={code} onChange={setCode} label="6-digit code" autoFocus />
      <button
        className="btn wide"
        style={{ marginTop: 22 }}
        disabled={verify.isPending || code.length !== CODE_LENGTH}
      >
        {verify.isPending ? "Checking…" : "Sign in"}
      </button>
      <p className="s" style={{ margin: "14px 0 0", textAlign: "center" }}>
        Lost your phone? Ask another admin to reset your two-factor setup.
      </p>
    </form>
  );
}
