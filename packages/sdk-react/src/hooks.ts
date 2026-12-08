import { useRef, useSyncExternalStore } from "react";

import type { FlagDetails, FlagMap, ToggleCtrlClient } from "@toggle-ctrl/js";

import { useClient } from "./context.js";
import type { ToggleCtrlStatus } from "./types.js";

// Returns the previous object when the content is the same, so React sees a stable snapshot.
function useStableSnapshot<T>(read: () => T): () => T {
  const previous = useRef<{ value: T; json: string } | undefined>(undefined);
  return () => {
    const value = read();
    const json = JSON.stringify(value);
    if (previous.current?.json === json) return previous.current.value;
    previous.current = { value, json };
    return value;
  };
}

export function useToggleCtrl(): ToggleCtrlClient {
  return useClient("useToggleCtrl");
}

export function useFlag(name: string): boolean {
  const client = useClient("useFlag");
  const read = () => client.isEnabled(name);
  return useSyncExternalStore(client.subscribe, read, read);
}

export function useFlags(): FlagMap {
  const client = useClient("useFlags");
  const read = useStableSnapshot(() => client.getAll());
  return useSyncExternalStore(client.subscribe, read, read);
}

export function useFlagDetails(name: string): FlagDetails {
  const client = useClient("useFlagDetails");
  const read = useStableSnapshot(() => client.getDetails(name));
  return useSyncExternalStore(client.subscribe, read, read);
}

export function useToggleCtrlStatus(): ToggleCtrlStatus {
  const client = useClient("useToggleCtrlStatus");
  const read = () => client.status;
  const status = useSyncExternalStore(client.subscribe, read, read);
  return { status, isReady: status !== "loading" };
}
