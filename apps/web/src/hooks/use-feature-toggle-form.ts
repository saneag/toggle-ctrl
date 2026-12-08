import { type FormEvent, useEffect, useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { FeatureToggleMutationVariables } from "../components/feature-toggle-panel.types.js";
import type { Environment, FeatureToggle, FeatureToggleInput } from "../types.js";
import { createFeatureToggle, updateFeatureToggle } from "../utils/feature-toggles.js";

const namePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function useFeatureToggleForm(
  organizationId: string,
  queryKey: readonly unknown[],
  environment: Environment | null,
) {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [editingToggle, setEditingToggle] = useState<FeatureToggle | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [formError, setFormError] = useState("");
  const saveMutation = useMutation({
    mutationFn: ({ toggleId, input }: FeatureToggleMutationVariables) =>
      toggleId
        ? updateFeatureToggle(organizationId, toggleId, input)
        : createFeatureToggle(organizationId, input),
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({ queryKey });
      if (variables.toggleId) {
        await queryClient.invalidateQueries({
          queryKey: ["feature-toggle-history", organizationId, variables.toggleId],
        });
      }
      setIsOpen(false);
      toast.success(variables.toggleId ? "Feature toggle updated." : "Feature toggle created.");
    },
    onError: (error) => setFormError(error.message),
  });

  useEffect(() => {
    if (!isOpen) return;
    setName(editingToggle?.name ?? "");
    setDescription(editingToggle?.description ?? "");
    setEnabled(false);
    setFormError("");
  }, [editingToggle, isOpen]);

  function openCreate() {
    setEditingToggle(null);
    setIsOpen(true);
  }

  function openEdit(toggle: FeatureToggle) {
    setEditingToggle(toggle);
    setIsOpen(true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    if (!namePattern.test(trimmedName)) {
      setFormError(
        "Use lowercase letters and numbers, separated by hyphens, like test-feature-toggle.",
      );
      return;
    }
    if (trimmedName.length > 120) {
      setFormError("Name must be 120 characters or fewer.");
      return;
    }
    if (trimmedDescription.length > 500) {
      setFormError("Description must be 500 characters or fewer.");
      return;
    }
    const input: FeatureToggleInput = {
      name: trimmedName,
      description: trimmedDescription || null,
      ...(!editingToggle && enabled && environment ? { enabledIn: [environment.id] } : {}),
    };
    setFormError("");
    saveMutation.mutate({ toggleId: editingToggle?.id, input });
  }

  return {
    isOpen,
    setIsOpen,
    isEditing: Boolean(editingToggle),
    name,
    setName,
    description,
    setDescription,
    enabled,
    setEnabled,
    formError,
    isPending: saveMutation.isPending,
    openCreate,
    openEdit,
    submit,
  };
}
