import type { FlagMap, ToggleCtrlClient } from "@toggle-ctrl/js";
import { computed, getCurrentScope, onScopeDispose, readonly, shallowRef } from "vue";
import type { Ref } from "vue";

import { useClient } from "./plugin.js";
import type { ToggleCtrlStatus } from "./types.js";

// Creates a ref that is refreshed whenever the client notifies, and stops with the scope.
function useClientValue<T>(client: ToggleCtrlClient, read: () => T): Readonly<Ref<T>> {
  const value = shallowRef(read());
  // On the server nothing changes after the first render, so there is nothing to subscribe to.
  if (typeof window === "undefined") return readonly(value) as Readonly<Ref<T>>;
  const unsubscribe = client.subscribe(() => {
    value.value = read();
  });
  if (getCurrentScope()) onScopeDispose(unsubscribe);
  return readonly(value) as Readonly<Ref<T>>;
}

export function useToggleCtrl(): ToggleCtrlClient {
  return useClient("useToggleCtrl");
}

export function useFlag(name: string): Readonly<Ref<boolean>> {
  const client = useClient("useFlag");
  return useClientValue(client, () => client.isEnabled(name));
}

export function useFlags(): Readonly<Ref<FlagMap>> {
  const client = useClient("useFlags");
  return useClientValue(client, () => client.getAll());
}

export function useToggleCtrlStatus(): ToggleCtrlStatus {
  const client = useClient("useToggleCtrlStatus");
  const status = useClientValue(client, () => client.status);
  return { status, isReady: computed(() => status.value !== "loading") };
}
