import { useEffect } from "react";

import { useLocation } from "react-router-dom";

const APP_NAME = "Toggle Ctrl";

function titleForPath(pathname: string, signedIn: boolean): string {
  if (pathname.startsWith("/workspaces/")) {
    if (pathname.endsWith("/members")) return `Members · ${APP_NAME}`;
    if (pathname.endsWith("/feature-toggles")) return `Feature toggles · ${APP_NAME}`;
    return `Workspace · ${APP_NAME}`;
  }
  if (pathname === "/help") return `Help center · ${APP_NAME}`;
  if (pathname === "/settings") return `Account settings · ${APP_NAME}`;
  if (pathname === "/signup") return `Create account · ${APP_NAME}`;
  if (pathname === "/forgot-password") return `Reset your password · ${APP_NAME}`;
  if (pathname === "/set-password") return `Set your password · ${APP_NAME}`;
  if (pathname === "/verify-email") return `Verify your email · ${APP_NAME}`;
  return signedIn ? `Your workspaces · ${APP_NAME}` : `Sign in · ${APP_NAME}`;
}

export function usePageTitle(signedIn: boolean): void {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = titleForPath(pathname, signedIn);
  }, [pathname, signedIn]);
}
