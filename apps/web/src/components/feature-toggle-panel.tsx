import { useState } from "react";

import { useSearchParams } from "react-router-dom";

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { useFeatureToggleForm } from "../hooks/use-feature-toggle-form.js";
import { useSelectedEnvironment } from "../hooks/use-selected-environment.js";
import { useToggleFilters } from "../hooks/use-toggle-filters.js";
import type { FeatureToggle } from "../types.js";
import { getEnvironments } from "../utils/environments.js";
import {
  deleteFeatureToggle,
  getDeletedFeatureToggles,
  getFeatureToggleHistory,
  getFeatureToggles,
  restoreFeatureToggle,
  updateFeatureToggleEnvironment,
} from "../utils/feature-toggles.js";
import { DeleteFeatureToggleDialog } from "./delete-feature-toggle-dialog.js";
import { DeletedFeatureTogglesDialog } from "./deleted-feature-toggles-dialog.js";
import { EnvironmentSwitcher } from "./environment-switcher.js";
import { FeatureToggleFormDialog } from "./feature-toggle-form-dialog.js";
import { FeatureToggleHistoryDialog } from "./feature-toggle-history-dialog.js";
import { FeatureToggleList } from "./feature-toggle-list.js";
import type { FeatureTogglePanelProps } from "./feature-toggle-panel.types.js";
import { FeatureToggleToolbar } from "./feature-toggle-toolbar.js";
import { SdkKeysSection } from "./sdk-keys-section.js";
import { TargetingDialog } from "./targeting-dialog.js";
import { Button } from "./ui/button.js";
import { Tabs, TabsList, TabsTrigger } from "./ui/tabs.js";

export function FeatureTogglePanel({ organizationId, role }: FeatureTogglePanelProps) {
  const isAdmin = role === "ADMIN";
  const canManage = role === "ADMIN" || role === "MANAGER";
  const [historyToggle, setHistoryToggle] = useState<FeatureToggle | null>(null);
  const [deletingToggle, setDeletingToggle] = useState<FeatureToggle | null>(null);
  const [targetingToggle, setTargetingToggle] = useState<FeatureToggle | null>(null);
  const [isDeletedDialogOpen, setIsDeletedDialogOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get("view") === "keys" ? "keys" : "toggles";
  const setView = (value: string) =>
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value === "keys") next.set("view", "keys");
        else next.delete("view");
        return next;
      },
      { replace: true },
    );
  const queryClient = useQueryClient();
  const queryKey = ["feature-toggles", organizationId];
  const deletedQueryKey = ["deleted-feature-toggles", organizationId];
  const environmentsQuery = useQuery({
    queryKey: ["environments", organizationId],
    queryFn: () => getEnvironments(organizationId),
  });
  const environments = environmentsQuery.data ?? [];
  const { environment, selectEnvironment } = useSelectedEnvironment(
    organizationId,
    environmentsQuery.data,
  );
  const canChangeState = isAdmin || (role === "MANAGER" && !environment?.isProtected);
  const toggleFilters = useToggleFilters();
  const form = useFeatureToggleForm(organizationId, queryKey, environment);

  const togglesQuery = useInfiniteQuery({
    queryKey: [...queryKey, environment?.id, toggleFilters.filters],
    queryFn: ({ pageParam }) =>
      getFeatureToggles(organizationId, pageParam, environment!.id, toggleFilters.filters),
    enabled: Boolean(environment),
    placeholderData: keepPreviousData,
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.hasMore ? lastPage.page + 1 : undefined),
  });
  const historyQuery = useQuery({
    queryKey: ["feature-toggle-history", organizationId, historyToggle?.id],
    queryFn: () => getFeatureToggleHistory(organizationId, historyToggle!.id),
    enabled: Boolean(historyToggle),
  });
  const deletedQuery = useQuery({
    queryKey: deletedQueryKey,
    queryFn: () => getDeletedFeatureToggles(organizationId),
    enabled: isDeletedDialogOpen,
  });

  const stateMutation = useMutation({
    mutationFn: (toggle: FeatureToggle) =>
      updateFeatureToggleEnvironment(organizationId, toggle.id, environment!.id, {
        enabled: !toggle.enabled,
      }),
    onSuccess: async (updated) => {
      await queryClient.invalidateQueries({ queryKey });
      await queryClient.invalidateQueries({
        queryKey: ["feature-toggle-history", organizationId, updated.id],
      });
    },
    onError: (error) => toast.error(error.message),
  });
  const deleteMutation = useMutation({
    mutationFn: (toggleId: string) => deleteFeatureToggle(organizationId, toggleId),
    onSuccess: async () => {
      setDeletingToggle(null);
      await queryClient.invalidateQueries({ queryKey });
      await queryClient.invalidateQueries({ queryKey: deletedQueryKey });
      toast.success("Feature toggle moved to deleted toggles.");
    },
    onError: (error) => toast.error(error.message),
  });
  const restoreMutation = useMutation({
    mutationFn: (toggleId: string) => restoreFeatureToggle(organizationId, toggleId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: deletedQueryKey }),
      ]);
      toast.success("Feature toggle restored.");
    },
    onError: (error) => toast.error(error.message),
  });
  const toggles = togglesQuery.data?.pages.flatMap((page) => page.toggles) ?? [];
  const totalToggleCount = togglesQuery.data?.pages[0]?.total ?? 0;

  return (
    <div className="space-y-5">
      {environment && (
        <EnvironmentSwitcher
          environments={environments}
          onSelect={selectEnvironment}
          selectedId={environment.id}
        />
      )}
      <Tabs onValueChange={setView} value={view}>
        <TabsList aria-label="Section" variant="line">
          <TabsTrigger value="toggles">Toggles</TabsTrigger>
          <TabsTrigger value="keys">Keys</TabsTrigger>
        </TabsList>
      </Tabs>

      {view === "keys" ? (
        environment && (
          <SdkKeysSection
            environment={environment}
            isAdmin={isAdmin}
            organizationId={organizationId}
          />
        )
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground text-sm">
              {totalToggleCount} {toggleFilters.hasFilters ? "matching" : "active"} feature toggle
              {totalToggleCount === 1 ? "" : "s"}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                aria-expanded={isDeletedDialogOpen}
                aria-label={
                  isDeletedDialogOpen
                    ? "Close deleted feature toggles"
                    : "Show deleted feature toggles"
                }
                className="hover:bg-secondary hover:text-secondary-foreground"
                onClick={() => setIsDeletedDialogOpen(true)}
                variant="outline"
              >
                <Trash2 aria-hidden="true" className="size-4" />
                Deleted toggles
              </Button>
              {canManage && (
                <Button onClick={form.openCreate}>
                  <Plus aria-hidden="true" className="size-4" />
                  Create toggle
                </Button>
              )}
            </div>
          </div>

          {environment && (
            <FeatureToggleToolbar
              environmentName={environment.name}
              filters={toggleFilters.filters}
              onSearchInputChange={toggleFilters.setSearchInput}
              onStateChange={toggleFilters.setState}
              onTargetedChange={toggleFilters.setTargeted}
              searchInput={toggleFilters.searchInput}
            />
          )}

          {environmentsQuery.isError ? (
            <div className="border-border bg-card rounded-xl border p-8 text-center">
              <p className="text-destructive text-sm" role="alert">
                {environmentsQuery.error.message}
              </p>
              <Button
                className="mt-3"
                onClick={() => void environmentsQuery.refetch()}
                variant="outline"
              >
                Try again
              </Button>
            </div>
          ) : !environment || togglesQuery.isPending ? (
            <div
              className="border-border bg-card text-muted-foreground rounded-xl border p-8 text-center text-sm"
              role="status"
            >
              Loading feature toggles…
            </div>
          ) : togglesQuery.isError ? (
            <div className="border-border bg-card rounded-xl border p-8 text-center">
              <p className="text-destructive text-sm" role="alert">
                {togglesQuery.error.message}
              </p>
              <Button
                className="mt-3"
                onClick={() => void togglesQuery.refetch()}
                variant="outline"
              >
                Try again
              </Button>
            </div>
          ) : (
            <FeatureToggleList
              toggles={toggles}
              hasFilters={toggleFilters.hasFilters}
              onClearFilters={toggleFilters.clear}
              environments={environments}
              environment={environment}
              canManage={canManage}
              canChangeState={canChangeState}
              isStatePending={stateMutation.isPending}
              hasNextPage={togglesQuery.hasNextPage}
              isFetchingNextPage={togglesQuery.isFetchingNextPage}
              onFetchNextPage={() => void togglesQuery.fetchNextPage()}
              onToggleState={(toggle) => stateMutation.mutate(toggle)}
              onViewHistory={setHistoryToggle}
              onEdit={form.openEdit}
              onEditTargeting={setTargetingToggle}
              onDelete={setDeletingToggle}
            />
          )}
        </>
      )}

      <DeleteFeatureToggleDialog
        toggle={deletingToggle}
        environments={environments}
        isPending={deleteMutation.isPending}
        onConfirm={(toggle) => deleteMutation.mutate(toggle.id)}
        onClose={() => setDeletingToggle(null)}
      />

      <DeletedFeatureTogglesDialog
        open={isDeletedDialogOpen}
        onOpenChange={setIsDeletedDialogOpen}
        deletedQuery={deletedQuery}
        canManage={canManage}
        isRestoring={restoreMutation.isPending}
        onRestore={(toggleId) => restoreMutation.mutate(toggleId)}
      />

      <FeatureToggleFormDialog
        open={form.isOpen}
        onOpenChange={form.setIsOpen}
        isEditing={form.isEditing}
        name={form.name}
        onNameChange={form.setName}
        description={form.description}
        onDescriptionChange={form.setDescription}
        enabled={form.enabled}
        onEnabledChange={form.setEnabled}
        environmentName={environment?.name ?? ""}
        canEnable={canChangeState}
        formError={form.formError}
        isPending={form.isPending}
        onSubmit={form.submit}
      />

      <FeatureToggleHistoryDialog
        toggle={historyToggle}
        historyQuery={historyQuery}
        onClose={() => setHistoryToggle(null)}
      />

      <TargetingDialog
        organizationId={organizationId}
        toggle={targetingToggle}
        environment={environment}
        onClose={() => setTargetingToggle(null)}
      />
    </div>
  );
}
