import type { IconName } from "../components/Icon";

export interface NavItem {
  path: string;
  icon: IconName;
  label: string;
  /** Task in docs/implementation-plan.md that builds the page. */
  task: string;
}

export interface NavGroup {
  heading?: string;
  items: NavItem[];
}

/** Sidebar navigation, in the order of the admin mockups. */
export const NAV: NavGroup[] = [
  { items: [{ path: "/dashboard", icon: "chart", label: "Dashboard", task: "M9-02" }] },
  {
    heading: "Content",
    items: [
      { path: "/courses", icon: "book", label: "Courses", task: "M2-02" },
      { path: "/generic-exercises", icon: "layers", label: "Generic exercises", task: "M2-04" },
      { path: "/blocks", icon: "sun", label: "Warm-up / cool-down", task: "M2-04" },
    ],
  },
  {
    heading: "People",
    items: [
      { path: "/users", icon: "users", label: "Users", task: "M4-03" },
      { path: "/feedback", icon: "msg", label: "Feedback", task: "M9-01" },
    ],
  },
  {
    heading: "System",
    items: [{ path: "/settings", icon: "gear", label: "Admins and legal", task: "M9-03" }],
  },
];
