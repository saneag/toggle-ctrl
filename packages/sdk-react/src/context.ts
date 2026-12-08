import { createContext, useContext } from "react";

import type { ToggleCtrlClient } from "@toggle-ctrl/js";

export const ToggleCtrlContext = createContext<ToggleCtrlClient | null>(null);

export function useClient(hookName: string): ToggleCtrlClient {
  const client = useContext(ToggleCtrlContext);
  if (!client) throw new Error(`${hookName} must be used inside ToggleCtrlProvider`);
  return client;
}
