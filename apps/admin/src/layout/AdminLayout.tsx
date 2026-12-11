import type { ReactNode } from "react";
import { NavLink, Outlet } from "react-router";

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
        {/* Signed-in admin and sign-out arrive with admin authentication (M1-01). */}
        <div className="me">
          <div className="avatar">A</div>
          <div className="grow">Admin</div>
          <Icon name="out" size="sm" />
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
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
