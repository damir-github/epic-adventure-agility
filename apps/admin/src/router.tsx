import { createBrowserRouter, Navigate } from "react-router";

import { InvitationPage } from "./account/InvitationPage";
import { ResetPasswordPage } from "./account/ResetPasswordPage";
import { RequireAdmin } from "./auth/RequireAdmin";
import { SignInPage } from "./auth/SignInPage";
import { TwoFactorSetupPage } from "./auth/TwoFactorSetupPage";
import { CoursePage } from "./courses/CoursePage";
import { CoursesPage } from "./courses/CoursesPage";
import { AccountLayout } from "./layout/AccountLayout";
import { AdminLayout } from "./layout/AdminLayout";
import { NAV } from "./layout/nav";

import { DashboardPage } from "./pages/DashboardPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { UserPage } from "./users/UserPage";
import { UsersPage } from "./users/UsersPage";

/** Pages that exist; the other sidebar entries show a placeholder. */
const BUILT = new Set(["/dashboard", "/courses", "/users"]);

const placeholders = NAV.flatMap((group) => group.items)
  .filter((item) => !BUILT.has(item.path))
  .map((item) => ({
    path: item.path,
    element: <PlaceholderPage title={item.label} task={item.task} />,
  }));

export const router = createBrowserRouter([
  { path: "/sign-in", element: <SignInPage /> },
  { path: "/setup-2fa", element: <TwoFactorSetupPage /> },
  {
    element: (
      <RequireAdmin>
        <AdminLayout />
      </RequireAdmin>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: "/dashboard", element: <DashboardPage /> },
      { path: "/courses", element: <CoursesPage /> },
      { path: "/courses/:id", element: <CoursePage /> },
      { path: "/users", element: <UsersPage /> },
      { path: "/users/:id", element: <UserPage /> },
      ...placeholders,
    ],
  },
  {
    path: "/account",
    element: <AccountLayout />,
    children: [
      { path: "invite/:token", element: <InvitationPage /> },
      { path: "reset/:token", element: <ResetPasswordPage /> },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
]);
