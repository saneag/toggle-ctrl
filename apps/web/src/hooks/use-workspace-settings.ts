import { useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { Organization, WorkspaceColor, WorkspaceIcon } from "../types.js";
import { updateOrganization } from "../utils/update-organization.js";

export function useWorkspaceSettings(
  activeId: string,
  organization: Organization | undefined,
  onError: (message: string) => void,
) {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState<WorkspaceIcon>("flag");
  const [color, setColor] = useState<WorkspaceColor>("teal");
  const [errorOrganizationId, setErrorOrganizationId] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () => updateOrganization(activeId, { name: name.trim(), icon, color }),
    onSuccess: (updated) => {
      queryClient.setQueryData<Organization>(["organization", activeId], (current) =>
        current ? { ...current, ...updated } : current,
      );
      void queryClient.invalidateQueries({ queryKey: ["workspace-search"] });
      setIsOpen(false);
      setErrorOrganizationId(null);
      toast.success("Workspace settings saved.");
    },
    onError: (error) => {
      setErrorOrganizationId(activeId);
      onError(error.message);
    },
  });
  const isDirty = Boolean(
    isOpen &&
    organization &&
    (name.trim() !== organization.name ||
      icon !== (organization.icon || "flag") ||
      color !== (organization.color || "teal")),
  );
  const hasFailed = mutation.isError && errorOrganizationId === activeId;
  const saveStatus = mutation.isPending
    ? "Saving…"
    : hasFailed
      ? "Not saved"
      : isDirty
        ? "Unsaved changes"
        : "Saved";
  const saveStatusColor = mutation.isPending
    ? "bg-amber-500"
    : hasFailed
      ? "bg-destructive"
      : isDirty
        ? "bg-amber-500"
        : "bg-primary";

  function open() {
    if (!organization) return;
    mutation.reset();
    setErrorOrganizationId(null);
    setName(organization.name);
    setIcon((organization.icon || "flag") as WorkspaceIcon);
    setColor((organization.color || "teal") as WorkspaceColor);
    setIsOpen(true);
  }

  return {
    isOpen,
    setIsOpen,
    name,
    setName,
    icon,
    setIcon,
    color,
    setColor,
    mutation,
    saveStatus,
    saveStatusColor,
    open,
  };
}
