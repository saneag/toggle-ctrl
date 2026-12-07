import { useNavigate } from "react-router-dom";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserRound } from "lucide-react";
import { toast } from "sonner";

import { useWorkspaceCreation } from "../hooks/use-workspace-creation.js";
import { getOrganizationSummary } from "../utils/get-organization-summary.js";
import { signOut } from "../utils/sign-out.js";
import { AccountDeactivateSection } from "./account-deactivate-section.js";
import { AccountDeleteSection } from "./account-delete-section.js";
import { AccountPasswordCard } from "./account-password-card.js";
import { AccountProfileCard } from "./account-profile-card.js";
import { AppPage } from "./app-page.js";
import { CreateWorkspaceDialog } from "./create-workspace-dialog.js";
import { Sidebar } from "./sidebar.js";
import type { AccountSettingsProps } from "./workspace.types.js";

export function AccountSettings({ user }: AccountSettingsProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const signOutMutation = useMutation({
    mutationFn: signOut,
    onSuccess: () => queryClient.setQueryData(["current-user"], null),
  });
  const creation = useWorkspaceCreation((message) => toast.error(message));
  const summaryQuery = useQuery({
    queryKey: ["organization-summary"],
    queryFn: getOrganizationSummary,
    staleTime: 30_000,
  });
  const hasAdminWorkspace = (summaryQuery.data?.admin ?? 0) > 0;
  const canCreateWorkspace = user.plan === "PRO" || user.isSuperAdmin || !hasAdminWorkspace;

  return (
    <AppPage className="md:flex">
      <Sidebar
        user={user}
        activeId=""
        onSelect={(id) => navigate("/workspaces/" + id)}
        onCreate={creation.open}
        canCreate={canCreateWorkspace}
        onLogout={() => signOutMutation.mutate()}
      />
      <main className="min-w-0 flex-1 px-5 py-10 sm:px-8 md:ml-[264px]">
        <section className="mx-auto w-full max-w-5xl">
          <header className="mb-8">
            <div className="text-primary mb-2 flex items-center gap-2 text-xs font-bold tracking-[0.14em] uppercase">
              <UserRound aria-hidden="true" className="size-4" />
              Your account
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Account settings</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Your profile and access to Toggle Ctrl.
            </p>
          </header>

          <div className="space-y-6">
            <AccountProfileCard user={user} />
            <AccountPasswordCard />
            <AccountDeactivateSection user={user} />
            <AccountDeleteSection user={user} />
          </div>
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
