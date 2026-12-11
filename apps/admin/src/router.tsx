import { createBrowserRouter, Navigate } from "react-router";

import { RequireAdmin } from "./auth/RequireAdmin";
import { SignInPage } from "./auth/SignInPage";
import { TwoFactorSetupPage } from "./auth/TwoFactorSetupPage";
import { AccountLayout } from "./layout/AccountLayout";
import { AdminLayout } from "./layout/AdminLayout";
import { NAV } from "./layout/nav";
import { ResetPasswordPage, SetPasswordPage } from "./pages/AccountPages";
import { DashboardPage } from "./pages/DashboardPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";

const placeholders = NAV.flatMap((group) => group.items)
  .filter((item) => item.path !== "/dashboard")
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
      ...placeholders,
    ],
  },
  {
    path: "/account",
    element: <AccountLayout />,
    children: [
      { path: "set-password", element: <SetPasswordPage /> },
      { path: "reset-password", element: <ResetPasswordPage /> },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
]);
