export type SdkKeyKind = "CLIENT" | "SERVER";

export type ParsedSdkKey = {
  type: SdkKeyKind;
  keyId: string;
  secret: string;
};

export type NewSdkKey = {
  key: string;
  keyId: string;
  type: SdkKeyKind;
  secret: string | null;
  secretHash: string | null;
  secretHint: string;
};

export type SdkKeyLifetime = {
  expiresAt: Date | null;
  revokedAt: Date | null;
};

export type SdkKeyInput = {
  type?: unknown;
  label?: unknown;
  allowedOrigins?: unknown;
};

export type SdkKeyRotateInput = {
  immediately?: unknown;
};

export type SdkKeyView = {
  id: string;
  keyId: string;
  type: SdkKeyKind;
  label: string | null;
  key: string | null;
  secretHint: string;
  allowedOrigins: string[];
  expiresAt: Date | null;
  lastUsedAt: Date | null;
  usedFromBrowser: boolean;
  createdBy: string | null;
  createdAt: Date;
};

export type CreatedSdkKeyView = Omit<SdkKeyView, "key"> & { key: string };

export type RotatedSdkKeyView = {
  key: CreatedSdkKeyView;
  previousExpiresAt: Date;
};

export type AuthenticatedSdkKey = {
  id: string;
  keyId: string;
  type: SdkKeyKind;
  environmentId: string;
  organizationId: string;
};

export type SdkKeyAuthOptions = {
  key: string | undefined;
  origin?: string | undefined;
  allowedTypes: SdkKeyKind[];
};
