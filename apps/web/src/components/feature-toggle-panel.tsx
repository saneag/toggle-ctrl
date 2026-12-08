import { useState } from "react";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { useFeatureToggleForm } from "../hooks/use-feature-toggle-form.js";
import type { FeatureToggle } from "../types.js";
import {
  deleteFeatureToggle,
  getDeletedFeatureToggles,
  getFeatureToggleHistory,
  getFeatureToggleSdkKey,
  getFeatureToggles,
  restoreFeatureToggle,
  rotateFeatureToggleSdkKey,
  updateFeatureToggle,
} from "../utils/feature-toggles.js";
import { DeletedFeatureTogglesDialog } from "./deleted-feature-toggles-dialog.js";
import { FeatureToggleFormDialog } from "./feature-toggle-form-dialog.js";
import { FeatureToggleHistoryDialog } from "./feature-toggle-history-dialog.js";
import { FeatureToggleList } from "./feature-toggle-list.js";
import type { FeatureTogglePanelProps } from "./feature-toggle-panel.types.js";
import { FeatureToggleSdkKeyCard } from "./feature-toggle-sdk-key-card.js";
import { RotateSdkKeyDialog } from "./rotate-sdk-key-dialog.js";
import { TargetingDialog } from "./targeting-dialog.js";
import { Button } from "./ui/button.js";

export function FeatureTogglePanel({ organizationId, role }: FeatureTogglePanelProps) {
  const isAdmin = role === "ADMIN";
  const canManage = role === "ADMIN" || role === "MANAGER";
  const [historyToggle, setHistoryToggle] = useState<FeatureToggle | null>(null);
  const [targetingToggle, setTargetingToggle] = useState<FeatureToggle | null>(null);
  const [isDeletedDialogOpen, setIsDeletedDialogOpen] = useState(false);
  const [isRotateDialogOpen, setIsRotateDialogOpen] = useState(false);
  const queryClient = useQueryClient();
  const queryKey = ["feature-toggles", organizationId];
  const deletedQueryKey = ["deleted-feature-toggles", organizationId];
  const form = useFeatureToggleForm(organizationId, queryKey);

  const togglesQuery = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => getFeatureToggles(organizationId, pageParam),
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
  const sdkKeyQuery = useQuery({
    queryKey: ["feature-toggle-sdk-key", organizationId],
    queryFn: () => getFeatureToggleSdkKey(organizationId),
    enabled: isAdmin,
    retry: false,
  });

  const stateMutation = useMutation({
    mutationFn: (toggle: FeatureToggle) =>
      updateFeatureToggle(organizationId, toggle.id, { enabled: !toggle.enabled }),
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
  const rotateMutation = useMutation({
    mutationFn: () => rotateFeatureToggleSdkKey(organizationId),
    onSuccess: (key) => {
      queryClient.setQueryData(["feature-toggle-sdk-key", organizationId], key);
      setIsRotateDialogOpen(false);
      toast.success("Workspace SDK key rotated.");
    },
    onError: (error) => toast.error(error.message),
  });

  const toggles = togglesQuery.data?.pages.flatMap((page) => page.toggles) ?? [];
  const totalToggleCount = togglesQuery.data?.pages[0]?.total ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          {totalToggleCount} active feature toggle{totalToggleCount === 1 ? "" : "s"}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            aria-expanded={isDeletedDialogOpen}
            aria-label={
              isDeletedDialogOpen ? "Close deleted feature toggles" : "Show deleted feature toggles"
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

      {togglesQuery.isPending ? (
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
          <Button className="mt-3" onClick={() => void togglesQuery.refetch()} variant="outline">
            Try again
          </Button>
        </div>
      ) : (
        <FeatureToggleList
          toggles={toggles}
          canManage={canManage}
          isStatePending={stateMutation.isPending}
          isDeletePending={deleteMutation.isPending}
          hasNextPage={togglesQuery.hasNextPage}
          isFetchingNextPage={togglesQuery.isFetchingNextPage}
          onFetchNextPage={() => void togglesQuery.fetchNextPage()}
          onToggleState={(toggle) => stateMutation.mutate(toggle)}
          onViewHistory={setHistoryToggle}
          onEdit={form.openEdit}
          onEditTargeting={setTargetingToggle}
          onDelete={(toggleId) => deleteMutation.mutate(toggleId)}
        />
      )}

      <DeletedFeatureTogglesDialog
        open={isDeletedDialogOpen}
        onOpenChange={setIsDeletedDialogOpen}
        deletedQuery={deletedQuery}
        canManage={canManage}
        isRestoring={restoreMutation.isPending}
        onRestore={(toggleId) => restoreMutation.mutate(toggleId)}
      />

      {isAdmin && (
        <FeatureToggleSdkKeyCard
          organizationId={organizationId}
          sdkKeyQuery={sdkKeyQuery}
          isRotating={rotateMutation.isPending}
          onRotate={() => setIsRotateDialogOpen(true)}
        />
      )}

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
        onClose={() => setTargetingToggle(null)}
      />

      <RotateSdkKeyDialog
        open={isRotateDialogOpen}
        onOpenChange={setIsRotateDialogOpen}
        isPending={rotateMutation.isPending}
        onConfirm={() => rotateMutation.mutate()}
      />
    </div>
  );
}
