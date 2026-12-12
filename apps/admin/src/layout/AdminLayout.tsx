import type { ReactNode } from "react";
import { NavLink, Outlet } from "react-router";

import { useAdminSession } from "../auth/session";
import { useSignOut } from "../auth/useSignOut";
import { Icon } from "../components/Icon";
import { NAV } from "./nav";

/** Page frame of every admin page: dark sidebar with navigation, content on the right. */
export function AdminLayout() {
  return (
    <div className="app">
      <aside className="side">
        <div className="brand">
          <div className="lg">
            <Icon name="paw" />
          </div>
          Epic Adventure
          <br />
          Agility admin
        </div>
        <nav aria-label="Main">
          {NAV.map((group, index) => (
            <div key={group.heading ?? index}>
              {group.heading && <div className="navh">{group.heading}</div>}
              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) => (isActive ? "nav on" : "nav")}
                >
                  <Icon name={item.icon} />
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <SignedInAdmin />
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}

/** Signed-in admin with initials and the sign-out button, at the bottom of the sidebar. */
function SignedInAdmin() {
  const admin = useAdminSession().data?.admin;
  const signOut = useSignOut();
  if (!admin) return null;
  return (
    <div className="me">
      <div className="avatar">{initials(admin.name)}</div>
      <div className="grow" title={admin.email}>
        {admin.name}
      </div>
      <button
        type="button"
        className="iconbtn"
        aria-label="Sign out"
        title="Sign out"
        onClick={() => signOut.mutate()}
        disabled={signOut.isPending}
      >
        <Icon name="out" size="sm" />
      </button>
    </div>
  );
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0]![0], parts.at(-1)![0]] : [parts[0]?.[0]];
  return letters.join("").toUpperCase() || "?";
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mhead">
      <div className="grow">
        <h1>{title}</h1>
      </div>
      {children}
    </header>
  );
}
