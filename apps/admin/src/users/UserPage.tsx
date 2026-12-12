import type { UserSummary } from "@eaa/api-contract";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router";

import { api, ApiError, call } from "../api";
import { Icon } from "../components/Icon";
import { initials } from "../layout/AdminLayout";
import { avatarColour, formatDate, formatDay, invitationExpired, StatusPill } from "./format";
import { USERS_KEY } from "./keys";

/**
 * User page, first part (FR-ADM-USER-02): account details and resending the invitation.
 * Mockup: admin §5 "User detail"; course access, devices, block and delete come with M4-03.
 */
export function UserPage() {
  const id = useParams().id ?? "";
  const queryClient = useQueryClient();
  const key = [...USERS_KEY, id];

  const user = useQuery({
    queryKey: key,
    queryFn: () => call(api.GET("/v1/admin/users/{id}", { params: { path: { id } } })),
    retry: false,
  });

  const resend = useMutation({
    mutationFn: () =>
      call(api.POST("/v1/admin/users/{id}/invitation", { params: { path: { id } } })),
    onSuccess: async (updated) => {
      queryClient.setQueryData(key, updated);
      await queryClient.invalidateQueries({ queryKey: USERS_KEY, exact: false });
    },
  });

  if (user.isPending) return <Header name="" />;
  if (user.isError) {
    const missing = user.error instanceof ApiError && user.error.status === 404;
    return (
      <>
        <Header name="User" />
        <div className="mbody">
          <div className="errbox" role="alert">
            <Icon name="warn" />
            <div>
              {missing ? "This user does not exist." : "Could not load the user. Reload the page."}
            </div>
          </div>
        </div>
      </>
    );
  }

  const data = user.data;
  return (
    <>
      <Header name={data.name} user={data} />
      <div className="mbody">
        <div className="row">
          <div style={{ flex: 1.35 }}>
            <div className="infobox">
              <Icon name="info" />
              <div>
                Course access, access history and signed-in devices are added in tasks M4-01 and
                M4-03 (see docs/implementation-plan.md).
              </div>
            </div>
          </div>
          <div style={{ flex: 1 }}>
            <div className="card">
              <h3>Account</h3>
              {resend.isSuccess && (
                <div className="infobox" role="status" style={{ marginBottom: 12 }}>
                  <Icon name="check" />
                  <div>A new invitation was sent. Earlier links no longer work.</div>
                </div>
              )}
              {resend.isError && (
                <div className="errbox" role="alert" style={{ marginBottom: 12 }}>
                  <Icon name="warn" />
                  <div>The invitation could not be sent. Try again.</div>
                </div>
              )}
              <dl className="account-dl">
                <dt className="muted">Email</dt>
                <dd>{data.email}</dd>
                <span />
                <dt className="muted">Invitation</dt>
                <dd>{invitationText(data)}</dd>
                {data.status === "invited" ? (
                  <button
                    type="button"
                    className="lnk"
                    onClick={() => resend.mutate()}
                    disabled={resend.isPending}
                  >
                    {resend.isPending ? "Sending…" : "Resend"}
                  </button>
                ) : (
                  <span />
                )}
                <dt className="muted">Last trained</dt>
                <dd>{data.lastTrainedAt ? formatDate(data.lastTrainedAt) : "never"}</dd>
                <span />
              </dl>
              <p className="s" style={{ margin: "12px 0 0", lineHeight: 1.4 }}>
                Training data (dogs, sessions, ratings, notes) is private to the user and not shown
                here.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function Header({ name, user }: { name: string; user?: UserSummary }) {
  return (
    <header className="mhead">
      {user && (
        <div
          className="avatar"
          style={{ width: 46, height: 46, fontSize: 16, background: avatarColour(user.id) }}
        >
          {initials(user.name)}
        </div>
      )}
      <div className="grow">
        <div className="crumb">
          <Link to="/users">Users</Link>
          {name && ` / ${name}`}
        </div>
        <h1>
          {name}
          {user && (
            <span style={{ verticalAlign: "middle", marginLeft: 8, fontSize: 14 }}>
              <StatusPill user={user} />
            </span>
          )}
        </h1>
      </div>
    </header>
  );
}

function invitationText(user: UserSummary): string {
  const invitation = user.invitation;
  if (!invitation) return "none";
  if (invitation.acceptedAt) return `Accepted ${formatDate(invitation.acceptedAt)}`;
  if (invitationExpired(user)) return `Expired ${formatDate(invitation.expiresAt)}`;
  return `Sent ${formatDate(invitation.sentAt)}, expires ${formatDay(invitation.expiresAt)}`;
}
