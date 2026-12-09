import { Link, useNavigate } from "react-router-dom";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CreditCard } from "lucide-react";
import { toast } from "sonner";

import { usePlanReport, useWorkspaceCreationLimit } from "../hooks/use-plan-report.js";
import { useWorkspaceCreation } from "../hooks/use-workspace-creation.js";
import { signOut } from "../utils/sign-out.js";
import { AppPage } from "./app-page.js";
import { CreateWorkspaceDialog } from "./create-workspace-dialog.js";
import { PlanBadge } from "./plan-badge.js";
import { PlanSummary } from "./plan-summary.js";
import { Sidebar } from "./sidebar.js";
import { SubscriptionSection } from "./subscription-section.js";
import type { AccountSettingsProps } from "./workspace.types.js";

export function PlanPage({ user }: AccountSettingsProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const signOutMutation = useMutation({
    mutationFn: signOut,
    onSuccess: () => queryClient.setQueryData(["current-user"], null),
  });
  const creation = useWorkspaceCreation((message) => toast.error(message));
  const creationLimit = useWorkspaceCreationLimit();
  const reportQuery = usePlanReport();
  const report = reportQuery.data;

  return (
    <AppPage className="md:flex">
      <Sidebar
        user={user}
        activeId=""
        onSelect={(id) => navigate("/workspaces/" + id)}
        onCreate={creation.open}
        canCreate={creationLimit.canCreate}
        limitMessage={creationLimit.limitMessage}
        onLogout={() => signOutMutation.mutate()}
      />
      <main className="min-w-0 flex-1 px-5 py-10 sm:px-8 md:ml-[264px]">
        <section className="mx-auto w-full max-w-5xl">
          <header className="mb-8">
            <div className="text-primary mb-2 flex items-center gap-2 text-xs font-bold tracking-[0.14em] uppercase">
              <CreditCard aria-hidden="true" className="size-4" />
              Plan
            </div>
            <h1 className="flex items-center gap-3 text-2xl font-bold tracking-tight">
              Plan and limits <PlanBadge user={user} />
            </h1>
            <p className="text-muted-foreground mt-1 text-sm">
              What your plan includes and how much of it each workspace you own is using.{" "}
              <Link className="text-primary underline" to="/settings">
                Back to account settings
              </Link>
            </p>
          </header>

          {reportQuery.isError && (
            <p className="text-destructive text-sm" role="alert">
              {reportQuery.error.message}
            </p>
          )}
          {report && (
            <div className="space-y-6">
              <PlanSummary report={report} />
              <SubscriptionSection />
            </div>
          )}
        </section>
      </main>
      <CreateWorkspaceDialog
        open={creation.isOpen}
        onOpenChange={creation.setIsOpen}
        name={creation.name}
        onNameChange={creation.setName}
        isPending={creation.mutation.isPending}
        onSubmit={creation.submit}
      />
    </AppPage>
  );
}
