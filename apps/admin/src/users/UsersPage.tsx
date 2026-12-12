import type { UserStatusFilter } from "@eaa/api-contract";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";

import { api, call } from "../api";
import { Icon } from "../components/Icon";
import { initials, PageHeader } from "../layout/AdminLayout";
import { formatDate, StatusPill, avatarColour } from "./format";
import { USERS_KEY } from "./keys";
import { NewUserDialog } from "./NewUserDialog";

const PAGE_SIZE = 50;

const STATUS_OPTIONS: { value: UserStatusFilter | ""; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "invited", label: "Invited" },
  { value: "invitation_expired", label: "Invitation expired" },
  { value: "blocked", label: "Blocked" },
];

/**
 * Users list with search and the new-user dialog (FR-ADM-USER-01, 02). Mockup: admin §5
 * "Users list, with new user". The courses and devices columns come with M4-03.
 */
export function UsersPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim(), 250);
  const [status, setStatus] = useState<UserStatusFilter | "">("");
  const [creating, setCreating] = useState(false);
  const [highlight, setHighlight] = useState<string>();

  const users = useInfiniteQuery({
    queryKey: [...USERS_KEY, { q, status }],
    queryFn: ({ pageParam }) =>
      call(
        api.GET("/v1/admin/users", {
          params: {
            query: {
              limit: PAGE_SIZE,
              ...(q && { q }),
              ...(status && { status }),
              ...(pageParam && { cursor: pageParam }),
            },
          },
        }),
      ),
    initialPageParam: "",
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const items = users.data?.pages.flatMap((page) => page.items) ?? [];
  const first = users.data?.pages[0];

  return (
    <>
      <PageHeader title="Users">
        <div className="search">
          <input
            className="input"
            type="search"
            placeholder="Search name or email"
            aria-label="Search users by name or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="iconbtn"
              aria-label="Clear search"
              onClick={() => setSearch("")}
            >
              <Icon name="x" size="sm" />
            </button>
          )}
        </div>
        <select
          className="select"
          aria-label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value as UserStatusFilter | "")}
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <button type="button" className="btn" onClick={() => setCreating(true)}>
          <Icon name="plus" size="sm" />
          New user
        </button>
      </PageHeader>
      <div className="mbody">
        {users.isError ? (
          <div className="errbox" role="alert">
            <Icon name="warn" />
            <div>Could not load the users. Reload the page to try again.</div>
          </div>
        ) : (
          <>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th>Last trained</th>
                </tr>
              </thead>
              <tbody>
                {items.map((user) => (
                  <tr
                    key={user.id}
                    className={user.id === highlight ? "link hl" : "link"}
                    onClick={() => void navigate(`/users/${user.id}`)}
                  >
                    <td>
                      <div className="who">
                        <div className="avatar" style={{ background: avatarColour(user.id) }}>
                          {initials(user.name)}
                        </div>
                        <Link className="t plain" to={`/users/${user.id}`}>
                          {user.name}
                        </Link>
                      </div>
                    </td>
                    <td>{user.email}</td>
                    <td>
                      <StatusPill user={user} withExpiry />
                    </td>
                    <td className={user.lastTrainedAt ? undefined : "muted"}>
                      {user.lastTrainedAt ? formatDate(user.lastTrainedAt) : "never"}
                    </td>
                  </tr>
                ))}
                {users.isSuccess && items.length === 0 && (
                  <tr>
                    <td colSpan={4} className="muted">
                      {first?.totalCount === 0
                        ? "No users yet. Create the first one with New user."
                        : "No users match."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {first && (
              <p className="s" style={{ margin: "10px 4px" }}>
                {summary(first.matchCount, first.totalCount, q, status !== "")}
              </p>
            )}
            {users.hasNextPage && (
              <button
                type="button"
                className="btn line"
                onClick={() => void users.fetchNextPage()}
                disabled={users.isFetchingNextPage}
              >
                {users.isFetchingNextPage ? "Loading…" : "Show more"}
              </button>
            )}
          </>
        )}
      </div>
      {creating && (
        <NewUserDialog
          onClose={() => setCreating(false)}
          onCreated={(user) => {
            setCreating(false);
            setSearch("");
            setStatus("");
            setHighlight(user.id);
          }}
        />
      )}
    </>
  );
}

function summary(matches: number, total: number, q: string, filtered: boolean): string {
  const users = (n: number) => `${n} ${n === 1 ? "user" : "users"}`;
  if (!q && !filtered) return `${users(total)}.`;
  const match = matches === 1 ? "matches" : "match";
  return q ? `${matches} of ${users(total)} ${match} “${q}”.` : `${matches} of ${users(total)}.`;
}

function useDebounced<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
