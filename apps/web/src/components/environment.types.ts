import type { Environment } from "../types.js";

export type EnvironmentSwitcherProps = {
  environments: Environment[];
  selectedId: string;
  onSelect: (environmentId: string) => void;
};

export type EnvironmentsSectionProps = {
  organizationId: string;
};

export type EnvironmentDeleteDialogProps = {
  environment: Environment | null;
  isPending: boolean;
  onConfirm: (environment: Environment, name: string) => void;
  onClose: () => void;
};
