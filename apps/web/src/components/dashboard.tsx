import { useState } from "react";

import { useNavigate } from "react-router-dom";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useWorkspaceCreation } from "../hooks/use-workspace-creation.js";
import { useWorkspaceDeletion } from "../hooks/use-workspace-deletion.js";
import { useWorkspaceMembers } from "../hooks/use-workspace-members.js";
import { useWorkspaceSettings } from "../hooks/use-workspace-settings.js";
import { useWorkspaceTheme } from "../hooks/use-workspace-theme.js";
import type { WorkspaceColor } from "../types.js";
import { acceptInvitation } from "../utils/accept-invitation.js";
import { getInvitations } from "../utils/get-invitations.js";
import { getOrganizationSummary } from "../utils/get-organization-summary.js";
import { getOrganization } from "../utils/get-organization.js";
import { removeMembers } from "../utils/remove-members.js";
import { signOut } from "../utils/sign-out.js";
import { AppPage } from "./app-page.js";
import { ConnectPage } from "./connect-page.js";
import { CreateWorkspaceDialog } from "./create-workspace-dialog.js";
import { DashboardHeader, DashboardLoading } from "./dashboard-header.js";
import { DashboardSectionCards } from "./dashboard-section-cards.js";
import { DashboardSectionHeader } from "./dashboard-section-header.js";
import { DashboardWelcome } from "./dashboard-welcome.js";
import { DeleteWorkspaceDialog } from "./delete-workspace-dialog.js";
import { FeatureTogglePanel } from "./feature-toggle-panel.js";
import { FirstRunChecklist } from "./first-run-checklist.js";
import { InviteForm } from "./invite-form.js";
import { MembersPanel } from "./members-panel.js";
import { PendingInvitations } from "./pending-invitations.js";
import { Sidebar, workspaceLimitMessage } from "./sidebar.js";
import { Button } from "./ui/button.js";
import { Dialog, DialogContent } from "./ui/dialog.js";
import { UsageCard } from "./usage-card.js";
import { WorkspaceSettingsDialog } from "./workspace-settings-dialog.js";
import { WorkspaceUnavailable } from "./workspace-unavailable.js";
import type { DashboardProps } from "./workspace.types.js";

export function Dashboard({ user, organizationId = "", section }: DashboardProps) {
  const navigate = useNavigate();
  const activeId = organizationId;
  const [notice, setNotice] = useState("");
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const queryClient = useQueryClient();
  const organizationQuery = useQuery({
    queryKey: ["organization", activeId],
    queryFn: () => getOrganization(activeId),
    enabled: Boolean(activeId),
    retry: false,
  });
  const organization = organizationQuery.data;
  const isAdmin = organization?.role === "ADMIN";
  const settings = useWorkspaceSettings(activeId, organization, setNotice);
  const deletion = useWorkspaceDeletion(activeId);
  const workspaceThemeColor = settings.isOpen
    ? settings.color
    : ((organization?.color || "teal") as WorkspaceColor);
  const organizationSummaryQuery = useQuery({
    queryKey: ["organization-summary"],
    queryFn: getOrganizationSummary,
    staleTime: 30_000,
  });
  const hasAdminWorkspace = (organizationSummaryQuery.data?.admin ?? 0) > 0;
  const canCreateWorkspace = user.plan === "PRO" || user.isSuperAdmin || !hasAdminWorkspace;

  useWorkspaceTheme(activeId, organization, workspaceThemeColor);
  const memberDirectory = useWorkspaceMembers(activeId);
  const invitationsQuery = useQuery({
    queryKey: ["invitations"],
    queryFn: getInvitations,
    retry: false,
  });
  const invitations = invitationsQuery.data ?? [];
  const creation = useWorkspaceCreation(setNotice);
  const acceptMutation = useMutation({
    mutationFn: acceptInvitation,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["invitations"] }),
        queryClient.invalidateQueries({ queryKey: ["current-user"] }),
        queryClient.invalidateQueries({ queryKey: ["organization-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["workspace-search"] }),
      ]);
      setNotice("Invitation accepted. Switch to the new workspace in the sidebar.");
    },
    onError: (error) => setNotice(error.message),
  });
  const removeMembersMutation = useMutation({
    mutationFn: removeMembers,
    onSuccess: async ({ deletedCount }) => {
      await queryClient.invalidateQueries({ queryKey: ["members", activeId] });
      toast.success(
        deletedCount === 1
          ? "Member removed from the workspace."
          : `${deletedCount} members removed from the workspace.`,
      );
    },
    onError: (error) => toast.error(error.message),
  });
  const signOutMutation = useMutation({
    mutationFn: signOut,
    onSuccess: () => queryClient.setQueryData(["current-user"], null),
    onError: (error) => setNotice(error.message),
  });

  return (
    <AppPage className="md:flex">
      <Sidebar
        user={user}
        activeId={activeId}
        onSelect={(id) => navigate("/workspaces/" + id)}
        onCreate={creation.open}
        canCreate={canCreateWorkspace}
        onLogout={() => signOutMutation.mutate()}
      />
      <main className="min-w-0 flex-1 md:ml-[264px]">
        <DashboardHeader
          workspaceName={organization?.name}
          saveStatus={settings.saveStatus}
          saveStatusColor={settings.saveStatusColor}
        />
        <section className="mx-auto w-full max-w-5xl p-5 sm:p-8">
          {section === null && !organizationQuery.isError && (
            <DashboardWelcome
              userName={user.name}
              organization={organization}
              isAdmin={isAdmin}
              onEdit={settings.open}
              onDelete={deletion.open}
            />
          )}
          {notice && (
            <p
              className="border-primary/20 bg-secondary text-foreground mb-6 rounded-md border px-4 py-3 text-sm"
              role="status"
            >
              {notice}
            </p>
          )}
          {invitations.length > 0 && (
            <PendingInvitations
              invitations={invitations}
              isAccepting={acceptMutation.isPending}
              onAccept={(invitationId) => acceptMutation.mutate(invitationId)}
            />
          )}
          {organizationQuery.isPending ? (
            <DashboardLoading />
          ) : organization ? (
            <>
              {section === null ? (
                <>
                  <DashboardSectionCards
                    onSelectSection={(target) => navigate(`/workspaces/${activeId}/${target}`)}
                  />
                  <FirstRunChecklist organizationId={activeId} userId={user.id} />
                  <UsageCard organizationId={activeId} />
                </>
              ) : (
                <>
                  <DashboardSectionHeader
                    section={section}
                    isAdmin={isAdmin}
                    onBack={() => navigate(`/workspaces/${activeId}`)}
                    onRefresh={memberDirectory.refetch}
                    onInvite={() => setIsInviteDialogOpen(true)}
                  />
                  {section === "members" ? (
                    <MembersPanel
                      members={memberDirectory.members}
                      isLoading={memberDirectory.isPending}
                      hasMoreMembers={memberDirectory.hasNextPage}
                      isLoadingMoreMembers={memberDirectory.isFetchingNextPage}
                      onLoadMoreMembers={memberDirectory.loadNextMembers}
                      isAdmin={isAdmin}
                      currentUserId={user.id}
                      isRemovingMembers={removeMembersMutation.isPending}
                      onRemoveMembers={async (selection) => {
                        await removeMembersMutation.mutateAsync({
                          organizationId: activeId,
                          ...selection,
                        });
                      }}
                      searchQuery={memberDirectory.searchQuery}
                      onSearchQueryChange={memberDirectory.setSearchQuery}
                      selectedRoles={memberDirectory.selectedRoles}
                      onSelectedRolesChange={memberDirectory.setSelectedRoles}
                      selectedStatuses={memberDirectory.selectedStatuses}
                      onSelectedStatusesChange={memberDirectory.setSelectedStatuses}
                    />
                  ) : section === "connect" ? (
                    <ConnectPage organizationId={activeId} />
                  ) : (
                    <FeatureTogglePanel organizationId={activeId} role={organization.role} />
                  )}
                </>
              )}
              {isAdmin && (
                <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
                  <DialogContent className="border-0 p-0 sm:max-w-2xl">
                    <InviteForm
                      organizationId={organization.id}
                      onCancel={() => setIsInviteDialogOpen(false)}
                      onInvited={(message) => {
                        setNotice(message);
                        memberDirectory.refetch();
                        setIsInviteDialogOpen(false);
                      }}
                    />
                  </DialogContent>
                </Dialog>
              )}
              {section === "members" && !isAdmin && (
                <div className="border-border bg-card text-muted-foreground mt-5 rounded-md border p-4 text-sm">
                  You have {organization.role.toLowerCase()} access in this workspace. Contact an
                  admin to invite new members.
                </div>
              )}
            </>
          ) : organizationQuery.isError ? (
            <WorkspaceUnavailable message={organizationQuery.error.message} />
          ) : (
            <div className="border-border bg-card mt-5 rounded-lg border p-6 sm:p-8">
              <h2 className="font-semibold">No workspace yet</h2>
              <p className="text-muted-foreground mt-2 max-w-lg text-sm">
                You can create one whenever you’re ready, or accept an invitation to join an
                existing workspace.
              </p>
              <span title={canCreateWorkspace ? undefined : workspaceLimitMessage}>
                <Button
                  className="mt-5"
                  onClick={creation.open}
                  disabled={!canCreateWorkspace || creation.mutation.isPending}
                >
                  {creation.mutation.isPending ? "Creating workspace…" : "Create workspace"}
                </Button>
              </span>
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
      <WorkspaceSettingsDialog
        open={settings.isOpen}
        onOpenChange={settings.setIsOpen}
        organization={organization}
        name={settings.name}
        onNameChange={settings.setName}
        icon={settings.icon}
        onIconChange={settings.setIcon}
        color={settings.color}
        onColorChange={settings.setColor}
        isPending={settings.mutation.isPending}
        onSubmit={() => settings.mutation.mutate()}
      />
      <DeleteWorkspaceDialog
        open={deletion.isOpen}
        onOpenChange={deletion.setIsOpen}
        organization={organization}
        confirmationName={deletion.confirmationName}
        onConfirmationNameChange={deletion.setConfirmationName}
        isPending={deletion.mutation.isPending}
        onConfirm={() => deletion.mutation.mutate()}
      />
    </AppPage>
  );
}
