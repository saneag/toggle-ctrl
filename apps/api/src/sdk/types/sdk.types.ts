import type { Targeting } from "@toggle-ctrl/evaluator";
import type { Request } from "express";

import type { AuthenticatedSdkKey } from "../../auth/types/sdk-key.types.js";

export type SdkErrorCode =
  | "INVALID_REQUEST"
  | "MISSING_KEY"
  | "INVALID_KEY"
  | "KEY_TYPE_NOT_ALLOWED"
  | "ORIGIN_NOT_ALLOWED"
  | "RATE_LIMITED"
  | "QUOTA_EXCEEDED"
  | "METHOD_NOT_ALLOWED"
  | "INTERNAL";

export type SdkErrorBody = {
  error: { code: SdkErrorCode; message: string };
};

export type SdkRequest = Request & { sdkKey?: AuthenticatedSdkKey };

export type SdkEnvironment = {
  id: string;
  name: string;
};

export type SdkToggle = {
  id: string;
  name: string;
  enabled: boolean;
  targeting: Targeting | null;
};

export type SdkRules = {
  environment: SdkEnvironment;
  version: number;
  toggles: SdkToggle[];
};

export type RulesCacheEntry = SdkRules & { loadedAt: number };
