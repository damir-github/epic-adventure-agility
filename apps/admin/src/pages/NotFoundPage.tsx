import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <div className="account">
      <div className="account-card">
        <h1>Page not found</h1>
        <p className="muted">
          <Link className="lnk" to="/dashboard">
            Go to the dashboard
          </Link>
        </p>
      </div>
    </div>
  );
}
