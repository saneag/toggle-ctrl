import { Suspense, lazy, useEffect, useState } from "react";

import { Navigate, Route, Routes, useParams, useSearchParams } from "react-router-dom";

import { useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";

import { AuthScreen } from "./components/auth-screen.js";
import { ForgotPasswordForm } from "./components/forgot-password-form.js";
import { SetPasswordForm } from "./components/set-password-form.js";
import { TermsAcceptanceDialog } from "./components/terms-acceptance-dialog.js";
import { Button } from "./components/ui/button.js";
import { VerifyEmail } from "./components/verify-email.js";
import type { WorkspaceRouteProps, WorkspaceSection } from "./components/workspace.types.js";
import { usePageTitle } from "./hooks/use-page-title.js";
import { getCurrentUser } from "./utils/get-current-user.js";

const loadAccountSettings = () => import("./components/account-settings.js");
const loadDashboard = () => import("./components/dashboard.js");
const loadHelpCenter = () => import("./components/help-center.js");
const loadPlanPage = () => import("./components/plan-page.js");
const loadWorkspaceHome = () => import("./components/workspace-home.js");

const AccountSettings = lazy(() =>
  loadAccountSettings().then((m) => ({ default: m.AccountSettings })),
);
const Dashboard = lazy(() => loadDashboard().then((m) => ({ default: m.Dashboard })));
const HelpCenter = lazy(() => loadHelpCenter().then((m) => ({ default: m.HelpCenter })));
const PlanPage = lazy(() => loadPlanPage().then((m) => ({ default: m.PlanPage })));
const WorkspaceHome = lazy(() => loadWorkspaceHome().then((m) => ({ default: m.WorkspaceHome })));

// Start downloading the page code while the session request is still in flight.
function preloadRoute(pathname: string) {
  if (pathname === "/") void loadWorkspaceHome();
  else if (pathname.startsWith("/workspaces/")) void loadDashboard();
  else if (pathname === "/help") void loadHelpCenter();
  else if (pathname === "/settings") void loadAccountSettings();
  else if (pathname === "/settings/plan") void loadPlanPage();
}

preloadRoute(window.location.pathname);

function RouteFallback() {
  return (
    <main
      className="app-page-surface bg-app-background grid min-h-svh place-items-center"
      role="status"
    >
      <LoaderCircle aria-label="Loading" className="text-primary size-10 animate-spin" />
    </main>
  );
}

export function App() {
  const {
    data: user,
    isPending,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["current-user"],
    queryFn: getCurrentUser,
    retry: false,
  });
  const [loadingStage, setLoadingStage] = useState(0);
  useEffect(() => {
    if (!isPending) {
      setLoadingStage(0);
      return;
    }

    setLoadingStage(0);
    const slowLoadingTimer = window.setTimeout(() => setLoadingStage(1), 5_000);
    const longLoadingTimer = window.setTimeout(() => setLoadingStage(2), 60_000);

    return () => {
      window.clearTimeout(slowLoadingTimer);
      window.clearTimeout(longLoadingTimer);
    };
  }, [isPending]);
  const [searchParams] = useSearchParams();
  const setupToken = searchParams.get("token");
  usePageTitle(Boolean(user));

  if (isPending)
    return (
      <main
        className="app-page-surface bg-app-background text-foreground grid min-h-svh place-items-center px-6"
        role="status"
        aria-live="polite"
      >
        <div className="flex max-w-md flex-col items-center gap-5 text-center">
          <LoaderCircle aria-hidden="true" className="text-primary size-10 animate-spin" />
          {loadingStage === 1 && (
            <p className="text-muted-foreground text-base font-medium">
              This is taking longer than expected. Please wait a little longer.
            </p>
          )}
          {loadingStage === 2 && (
            <p className="text-destructive text-base font-semibold">
              We’re very sorry this is taking so long. Please reload the page.
            </p>
          )}
        </div>
      </main>
    );
  if (isError)
    return (
      <main className="app-page-surface bg-app-background text-foreground grid min-h-svh place-items-center px-6">
        <div className="flex max-w-md flex-col items-center gap-4 text-center">
          <h1 className="text-xl font-semibold">Could not load your session</h1>
          <p className="text-muted-foreground text-sm" role="alert">
            {error instanceof Error ? error.message : "Please try again."}
          </p>
          <Button onClick={() => void refetch()}>Try again</Button>
        </div>
      </main>
    );

  return (
    <Suspense fallback={<RouteFallback />}>
      {user && <TermsAcceptanceDialog user={user} />}
      <Routes>
        <Route path="/" element={user ? <WorkspaceHome user={user} /> : <AuthScreen />} />
        <Route
          path="/workspaces/:organizationId/:section?"
          element={user ? <WorkspaceRoute user={user} /> : <AuthScreen />}
        />
        <Route path="/signup" element={user ? <Navigate to="/" replace /> : <AuthScreen />} />
        <Route path="/help" element={user ? <HelpCenter user={user} /> : <AuthScreen />} />
        <Route path="/settings" element={user ? <AccountSettings user={user} /> : <AuthScreen />} />
        <Route path="/settings/plan" element={user ? <PlanPage user={user} /> : <AuthScreen />} />
        <Route
          path="/forgot-password"
          element={
            user ? (
              <Navigate to="/" replace />
            ) : (
              <AuthScreen heading="Reset your password.">
                <ForgotPasswordForm />
              </AuthScreen>
            )
          }
        />
        <Route
          path="/set-password"
          element={
            user ? (
              <Navigate to="/" replace />
            ) : setupToken ? (
              <AuthScreen>
                <SetPasswordForm
                  token={setupToken}
                  email={searchParams.get("email") ?? "your account"}
                />
              </AuthScreen>
            ) : (
              <AuthScreen />
            )
          }
        />
        <Route
          path="/verify-email"
          element={
            <AuthScreen heading="Verify your email.">
              <VerifyEmail token={setupToken} />
            </AuthScreen>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

const workspaceSections = ["members", "feature-toggles", "connect"];

function WorkspaceRoute({ user }: WorkspaceRouteProps) {
  const { organizationId, section } = useParams();
  if (!organizationId) {
    return <Navigate to="/" replace />;
  }
  if (section && !workspaceSections.includes(section)) {
    return <Navigate to={`/workspaces/${organizationId}`} replace />;
  }
  return (
    <Dashboard
      user={user}
      organizationId={organizationId}
      section={section ? (section as WorkspaceSection) : null}
    />
  );
}
