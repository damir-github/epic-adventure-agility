import type { AdminSessionInfo } from "@eaa/api-contract";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { api, ApiError, call, SESSION_EXPIRED, sessionEvents } from "../api";

export const SESSION_KEY = ["admin-session"] as const;

/** The admin session: `null` when signed out; `step` says which sign-in step is next. */
export function useAdminSession() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const expired = () => queryClient.setQueryData(SESSION_KEY, null);
    sessionEvents.addEventListener(SESSION_EXPIRED, expired);
    return () => sessionEvents.removeEventListener(SESSION_EXPIRED, expired);
  }, [queryClient]);

  return useQuery({
    queryKey: SESSION_KEY,
    queryFn: async (): Promise<AdminSessionInfo | null> => {
      try {
        return await call(api.GET("/v1/admin/auth/session"));
      } catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          return null;
        }
        throw error;
      }
    },
    staleTime: Infinity,
    retry: false,
  });
}

/** The route for a session's next sign-in step. */
export function pathForStep(session: AdminSessionInfo | null | undefined): string {
  if (!session) return "/sign-in";
  if (session.step === "enrol") return "/setup-2fa";
  if (session.step === "totp") return "/sign-in";
  return "/dashboard";
}

/** English texts for the error codes of the sign-in endpoints. */
export function signInErrorText(error: unknown): string {
  if (!(error instanceof ApiError)) return "Something went wrong. Try again.";
  switch (error.code) {
    case "INVALID_CREDENTIALS":
      return "Email or password is not correct.";
    case "INVALID_TOTP_CODE": {
      const left = error.details?.attemptsLeft;
      return typeof left === "number"
        ? `The code is not correct. ${left} ${left === 1 ? "attempt" : "attempts"} left.`
        : "The code is not correct.";
    }
    case "TOTP_ATTEMPTS_EXCEEDED":
      return "Too many wrong codes. Sign in again.";
    case "BAD_REQUEST":
      return "Check the email address and try again.";
    case "NETWORK_ERROR":
      return "Could not reach the server. Check your connection and try again.";
    default:
      return "Something went wrong. Try again.";
  }
}
