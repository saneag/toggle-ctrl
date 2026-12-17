import { type FormEvent, useEffect, useState } from "react";

import { useNavigate } from "react-router-dom";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { useHomeWorkspaceSection, workspacePageSize } from "../hooks/use-home-workspace-section.js";
import { usePendingInvitations } from "../hooks/use-pending-invitations.js";
import { useWorkspaceCreationLimit } from "../hooks/use-plan-report.js";
import { useWorkspaceFavorites } from "../hooks/use-workspace-favorites.js";
import { createOrganization } from "../utils/create-organization.js";
import { getOrganizationSummary } from "../utils/get-organization-summary.js";
import { searchWorkspaces } from "../utils/search-workspaces.js";
import { showApiError } from "../utils/show-api-error.js";
import { signOut } from "../utils/sign-out.js";
import { AppPage } from "./app-page.js";
import { EmailVerificationBanner } from "./email-verification-banner.js";
import { LimitNotice } from "./limit-notice.js";
import { PendingInvitations } from "./pending-invitations.js";
import { Sidebar } from "./sidebar.js";
import { Button } from "./ui/button.js";
import { WorkspaceGroup } from "./workspace-group.js";
import { WorkspaceHomeCreateDialog } from "./workspace-home-create-dialog.js";
import { WorkspaceSearchBar } from "./workspace-search-bar.js";
import { WorkspaceSearchResults } from "./workspace-search-results.js";
import type {
  WorkspaceGroupId,
  WorkspaceHomeProps,
  WorkspaceSearchScope,
  WorkspaceSectionCollapseState,
} from "./workspace.types.js";

export function WorkspaceHome({ user }: WorkspaceHomeProps) {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [workspaceName, setWorkspaceName] = useState("");
  const [workspaceSearch, setWorkspaceSearch] = useState("");
  const [debouncedWorkspaceSearch, setDebouncedWorkspaceSearch] = useState("");
  const [workspaceSearchScopes, setWorkspaceSearchScopes] = useState<WorkspaceSearchScope[]>([]);
  const [sectionCollapseOverrides, setSectionCollapseOverrides] =
    useState<WorkspaceSectionCollapseState>({});
  const { favoriteIds, favoriteWorkspaces, hasLoadedFavorites, isFavoritePending, toggleFavorite } =
    useWorkspaceFavorites(user.id);
  const pendingInvitations = usePendingInvitations();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const summaryQuery = useQuery({
    queryKey: ["organization-summary"],
    queryFn: getOrganizationSummary,
    staleTime: 30_000,
  });
  const summary = summaryQuery.data;
  const creationLimit = useWorkspaceCreationLimit();

  useEffect(() => {
    const debounceTimer = window.setTimeout(() => {
      setDebouncedWorkspaceSearch(workspaceSearch.trim());
    }, 350);
    return () => window.clearTimeout(debounceTimer);
  }, [workspaceSearch]);

  const workspaceResults = useInfiniteQuery({
    queryKey: ["workspace-search", debouncedWorkspaceSearch, workspaceSearchScopes],
    queryFn: ({ pageParam }) =>
      searchWorkspaces(debouncedWorkspaceSearch, {
        scopes: workspaceSearchScopes,
        page: pageParam,
        pageSize: workspacePageSize,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page * lastPage.pageSize < lastPage.total ? lastPage.page + 1 : undefined,
    enabled: Boolean(debouncedWorkspaceSearch),
    staleTime: 30_000,
  });

  function toggleSection(id: WorkspaceGroupId, isCollapsed: boolean) {
    setSectionCollapseOverrides((overrides) => ({ ...overrides, [id]: !isCollapsed }));
  }

  const isFavoritesCollapsed =
    sectionCollapseOverrides.favorites ?? (summary?.favorites ?? 0) === 0;
  const isAdminCollapsed = sectionCollapseOverrides.admin ?? (summary?.adminUnfavorited ?? 0) === 0;
  const isAssignedCollapsed =
    sectionCollapseOverrides.assigned ?? (summary?.assignedUnfavorited ?? 0) === 0;
  const isSearchActive = Boolean(workspaceSearch.trim());

  const assignedWorkspacesQuery = useHomeWorkspaceSection({
    section: "assigned",
    enabled: !isSearchActive && !isAssignedCollapsed,
  });
  const adminWorkspacesQuery = useHomeWorkspaceSection({
    section: "admin",
    enabled: !isSearchActive && !isAdminCollapsed,
  });
  const favoriteWorkspacesQuery = useHomeWorkspaceSection({
    section: "favorites",
    enabled: !isSearchActive && !isFavoritesCollapsed,
    initialItems: hasLoadedFavorites ? favoriteWorkspaces : undefined,
    initialTotal: summary?.favorites ?? favoriteWorkspaces.length,
  });

  const searchWorkspacesList = workspaceResults.data?.pages.flatMap((page) => page.items) ?? [];
  const favoriteHomeWorkspaces =
    favoriteWorkspacesQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const adminHomeWorkspaces = adminWorkspacesQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const assignedHomeWorkspaces =
    assignedWorkspacesQuery.data?.pages.flatMap((page) => page.items) ?? [];

  const organizationMutation = useMutation({
    mutationFn: createOrganization,
    onSuccess: (created) => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["organization-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["workspace-search"] }),
        queryClient.invalidateQueries({ queryKey: ["plan"] }),
      ]);
      setIsCreateDialogOpen(false);
      setWorkspaceName("");
      toast.success("New workspace was created.");
      navigate("/workspaces/" + created.id);
    },
    onError: showApiError,
  });
  const signOutMutation = useMutation({
    mutationFn: signOut,
    onSuccess: () => queryClient.setQueryData(["current-user"], null),
    onError: (error) => toast.error(error.message),
  });

  function openCreateDialog() {
    setWorkspaceName("");
    setIsCreateDialogOpen(true);
  }

  function submitOrganization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = workspaceName.trim();
    if (name) organizationMutation.mutate(name);
  }

  return (
    <AppPage className="md:flex">
      <Sidebar
        user={user}
        activeId=""
        onSelect={(id) => navigate("/workspaces/" + id)}
        onCreate={openCreateDialog}
        canCreate={creationLimit.canCreate}
        limitMessage={creationLimit.limitMessage}
        onLogout={() => signOutMutation.mutate()}
      />
      <main className="min-w-0 flex-1 px-5 py-10 sm:px-8 md:ml-[264px]">
        <section className="mx-auto w-full max-w-5xl">
          <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-bold tracking-tight">Your workspaces</h1>
            <LimitNotice message={creationLimit.canCreate ? null : creationLimit.limitMessage}>
              <Button disabled={!creationLimit.canCreate} onClick={openCreateDialog} type="button">
                <Plus aria-hidden="true" className="size-4" />
                Create workspace
              </Button>
            </LimitNotice>
          </div>
          <EmailVerificationBanner user={user} />
          {pendingInvitations.invitations.length > 0 && (
            <PendingInvitations
              invitations={pendingInvitations.invitations}
              isAccepting={pendingInvitations.isAccepting}
              onAccept={pendingInvitations.accept}
            />
          )}
          <WorkspaceSearchBar
            search={workspaceSearch}
            onSearchChange={setWorkspaceSearch}
            scopes={workspaceSearchScopes}
            onScopesChange={setWorkspaceSearchScopes}
          />
          {isSearchActive ? (
            <WorkspaceSearchResults
              isSearching={
                workspaceSearch.trim() !== debouncedWorkspaceSearch || workspaceResults.isPending
              }
              isError={workspaceResults.isError}
              workspaces={searchWorkspacesList}
              favoriteIds={favoriteIds}
              isFavoritePending={isFavoritePending}
              onToggleFavorite={toggleFavorite}
              hasNextPage={workspaceResults.hasNextPage}
              isFetchingNextPage={workspaceResults.isFetchingNextPage}
              onFetchNextPage={() => void workspaceResults.fetchNextPage()}
            />
          ) : (
            <div className="space-y-9">
              <WorkspaceGroup
                id="favorites"
                title="Favorites"
                description="Your pinned workspaces for quick access."
                workspaces={favoriteHomeWorkspaces}
                emptyMessage="Favorite a workspace from the sidebar to keep it close at hand."
                isCollapsed={isFavoritesCollapsed}
                workspaceCount={summary?.favorites ?? favoriteWorkspaces.length}
                isLoading={favoriteWorkspacesQuery.isPending}
                hasMoreWorkspaces={favoriteWorkspacesQuery.hasNextPage ?? false}
                isLoadingMoreWorkspaces={favoriteWorkspacesQuery.isFetchingNextPage}
                onLoadMoreWorkspaces={() => void favoriteWorkspacesQuery.fetchNextPage()}
                onToggle={toggleSection}
                isFavoritePending={isFavoritePending}
                onToggleFavorite={toggleFavorite}
              />
              <WorkspaceGroup
                id="admin"
                title="Admin workspaces"
                description="Workspaces where you manage members and settings."
                workspaces={adminHomeWorkspaces}
                emptyMessage="You don’t have admin access to any workspaces."
                isCollapsed={isAdminCollapsed}
                workspaceCount={
                  summary?.adminUnfavorited ?? adminWorkspacesQuery.data?.pages[0]?.total ?? 0
                }
                isLoading={adminWorkspacesQuery.isPending}
                hasMoreWorkspaces={adminWorkspacesQuery.hasNextPage ?? false}
                isLoadingMoreWorkspaces={adminWorkspacesQuery.isFetchingNextPage}
                onLoadMoreWorkspaces={() => void adminWorkspacesQuery.fetchNextPage()}
                onToggle={toggleSection}
                isFavoritePending={isFavoritePending}
                onToggleFavorite={toggleFavorite}
              />
              <WorkspaceGroup
                id="assigned"
                title="Viewer and manager workspaces"
                description="Workspaces where you have viewer or manager access."
                workspaces={assignedHomeWorkspaces}
                emptyMessage="You don’t have viewer or manager access to any workspaces."
                isCollapsed={isAssignedCollapsed}
                workspaceCount={
                  summary?.assignedUnfavorited ?? assignedWorkspacesQuery.data?.pages[0]?.total ?? 0
                }
                isLoading={assignedWorkspacesQuery.isPending}
                hasMoreWorkspaces={assignedWorkspacesQuery.hasNextPage ?? false}
                isLoadingMoreWorkspaces={assignedWorkspacesQuery.isFetchingNextPage}
                onLoadMoreWorkspaces={() => void assignedWorkspacesQuery.fetchNextPage()}
                onToggle={toggleSection}
                isFavoritePending={isFavoritePending}
                onToggleFavorite={toggleFavorite}
              />
            </div>
          )}
        </section>
      </main>
      <WorkspaceHomeCreateDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        name={workspaceName}
        onNameChange={setWorkspaceName}
        isPending={organizationMutation.isPending}
        onSubmit={submitOrganization}
      />
    </AppPage>
  );
}
