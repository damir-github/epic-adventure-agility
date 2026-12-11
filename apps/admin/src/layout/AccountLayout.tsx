import { Outlet } from "react-router";

import { Icon } from "../components/Icon";

/**
 * Public account pages (`/account/*`: set password, reset password), opened from emails on a
 * phone. No admin session and no sidebar; content follows the mobile mockups' account screens.
 */
export function AccountLayout() {
  return (
    <div className="account">
      <div className="account-card">
        <div className="logo">
          <Icon name="paw" size="lg" />
        </div>
        <Outlet />
      </div>
    </div>
  );
}
