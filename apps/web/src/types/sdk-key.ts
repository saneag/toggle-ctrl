export type SdkKeyType = "CLIENT" | "SERVER";

export type SdkKey = {
  id: string;
  keyId: string;
  type: SdkKeyType;
  label: string | null;
  key: string | null;
  secretHint: string;
  allowedOrigins: string[];
  expiresAt: string | null;
  lastUsedAt: string | null;
  usedFromBrowser: boolean;
  createdBy: string | null;
  createdAt: string;
};

export type CreatedSdkKey = SdkKey & { key: string };

export type RotatedSdkKey = {
  key: CreatedSdkKey;
  previousExpiresAt: string;
};

export type SdkKeyInput = {
  type?: SdkKeyType;
  label?: string | null;
  allowedOrigins?: string[];
};
