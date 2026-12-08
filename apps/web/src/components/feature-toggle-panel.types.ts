import type { FormEvent, ReactElement } from "react";

import type { UseQueryResult } from "@tanstack/react-query";

import type {
  DeletedFeatureToggle,
  Environment,
  FeatureToggle,
  FeatureToggleAuditEvent,
  FeatureToggleFilters,
  FeatureToggleInput,
  FeatureToggleStateFilter,
} from "../types.js";

export type FeatureTogglePanelProps = {
  organizationId: string;
  role: string;
};

export type FeatureToggleMutationVariables = {
  toggleId?: string;
  input: FeatureToggleInput;
};

export type FeatureToggleToolbarProps = {
  environmentName: string;
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  filters: FeatureToggleFilters;
  onStateChange: (state: FeatureToggleStateFilter | null) => void;
  onTargetedChange: (targeted: boolean) => void;
};

export type FeatureToggleListProps = {
  toggles: FeatureToggle[];
  hasFilters: boolean;
  onClearFilters: () => void;
  environments: Environment[];
  environment: Environment;
  canManage: boolean;
  canChangeState: boolean;
  isStatePending: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onFetchNextPage: () => void;
  onToggleState: (toggle: FeatureToggle) => void;
  onViewHistory: (toggle: FeatureToggle) => void;
  onEdit: (toggle: FeatureToggle) => void;
  onEditTargeting: (toggle: FeatureToggle) => void;
  onDelete: (toggle: FeatureToggle) => void;
};

export type DeleteFeatureToggleDialogProps = {
  toggle: FeatureToggle | null;
  environments: Environment[];
  isPending: boolean;
  onConfirm: (toggle: FeatureToggle) => void;
  onClose: () => void;
};

export type DeletedFeatureTogglesDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deletedQuery: UseQueryResult<DeletedFeatureToggle[]>;
  canManage: boolean;
  isRestoring: boolean;
  onRestore: (toggleId: string) => void;
};

export type FeatureToggleFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isEditing: boolean;
  name: string;
  onNameChange: (name: string) => void;
  description: string;
  onDescriptionChange: (description: string) => void;
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  environmentName: string;
  canEnable: boolean;
  formError: string;
  isPending: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export type FeatureToggleHistoryDialogProps = {
  toggle: FeatureToggle | null;
  historyQuery: UseQueryResult<FeatureToggleAuditEvent[]>;
  onClose: () => void;
};

export type LockedControlProps = {
  isLocked: boolean;
  reason: string;
  children: ReactElement;
};
