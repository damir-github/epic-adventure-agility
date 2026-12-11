import type { ReactNode } from "react";
import { Navigate } from "react-router";

import { AuthLayout } from "./AuthLayout";
import { pathForStep, useAdminSession } from "./session";

/** Shows admin pages only to a fully signed-in admin; others go to their next sign-in step. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const session = useAdminSession();
  if (session.isPending) return <AuthLayout />;
  if (session.isError) {
    return (
      <AuthLayout>
        <div className="card auth-card">
          <h2>Cannot reach the server</h2>
          <p className="muted lead">Check your connection and reload the page.</p>
          <button className="btn wide" onClick={() => void session.refetch()}>
            Try again
          </button>
        </div>
      </AuthLayout>
    );
  }
  if (session.data?.step !== "done") return <Navigate to={pathForStep(session.data)} replace />;
  return children;
}
