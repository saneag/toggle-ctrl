import type { CreatedSdkKey, Environment, SdkKey, SdkKeyInput } from "../types.js";

export type SdkKeysSectionProps = {
  organizationId: string;
  environment: Environment;
  isAdmin: boolean;
};

export type SdkKeyActionsProps = {
  sdkKey: SdkKey;
  isAdmin: boolean;
  onRotate: (sdkKey: SdkKey) => void;
  onRevoke: (sdkKey: SdkKey) => void;
};

export type SdkClientKeyCardProps = SdkKeyActionsProps & {
  isSaving: boolean;
  onSaveOrigins: (sdkKey: SdkKey, allowedOrigins: string[]) => void;
};

export type SdkServerKeyListProps = Omit<SdkKeyActionsProps, "sdkKey"> & {
  keys: SdkKey[];
};

export type CreateSdkKeyDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  environmentName: string;
  isPending: boolean;
  onCreate: (input: SdkKeyInput) => void;
};

export type SdkKeyRevealDialogProps = {
  sdkKey: CreatedSdkKey | null;
  onDone: () => void;
};

export type RotateSdkKeyDialogProps = {
  sdkKey: SdkKey | null;
  isPending: boolean;
  onConfirm: (immediately: boolean) => void;
  onClose: () => void;
};

export type RevokeSdkKeyDialogProps = {
  sdkKey: SdkKey | null;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
};
