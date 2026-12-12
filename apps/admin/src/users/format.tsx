import type { UserSummary } from "@eaa/api-contract";

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

/** "8 Dec 2026". */
export function formatDate(iso: string): string {
  return DATE.format(new Date(iso));
}

/** "11 Dec". */
export function formatDay(iso: string): string {
  return DAY.format(new Date(iso));
}

/** True when an invited user's newest link has expired. */
export function invitationExpired(user: UserSummary, now = Date.now()): boolean {
  return (
    user.status === "invited" && (!user.invitation || Date.parse(user.invitation.expiresAt) <= now)
  );
}

/** The status pill of the users list and the user page (admin mockup §5). */
export function StatusPill({
  user,
  withExpiry = false,
}: {
  user: UserSummary;
  withExpiry?: boolean;
}) {
  if (user.status === "active") return <span className="pill pub">Active</span>;
  if (user.status === "blocked") return <span className="pill draft">Blocked</span>;
  if (invitationExpired(user)) return <span className="pill fail">Invitation expired</span>;
  return (
    <>
      <span className="pill warn">Invited</span>
      {withExpiry && user.invitation && (
        <>
          {" "}
          <span className="s">expires {formatDay(user.invitation.expiresAt)}</span>
        </>
      )}
    </>
  );
}

const AVATAR_COLOURS = ["#1f7a5a", "#b98d5a", "#9aa19d", "#7a3da6", "#1d5fa8", "#a8552d"];

/** A stable avatar colour per user. */
export function avatarColour(id: string): string {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return AVATAR_COLOURS[hash % AVATAR_COLOURS.length]!;
}
