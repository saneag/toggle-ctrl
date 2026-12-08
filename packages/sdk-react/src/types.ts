import type { ReactNode } from "react";

import type { ClientOptions, SdkUser, ToggleCtrlClient } from "@toggle-ctrl/js";

export type ToggleCtrlProviderProps = {
  client?: ToggleCtrlClient;
  options?: ClientOptions;
  user?: SdkUser;
  children?: ReactNode;
};

export type FeatureProps = {
  name: string;
  fallback?: ReactNode;
  children?: ReactNode;
};

export type ToggleCtrlStatus = {
  status: ToggleCtrlClient["status"];
  isReady: boolean;
};
