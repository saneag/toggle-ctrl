import type { FlagMap, ToggleCtrlClient } from "@toggle-ctrl/js";
import { readable } from "svelte/store";
import type { Readable } from "svelte/store";

import { getToggleCtrl } from "./context.js";

// The client is subscribed to only while the store has subscribers.
function clientStore<T>(
  client: ToggleCtrlClient,
  read: () => T,
  isSame: (a: T, b: T) => boolean,
): Readable<T> {
  return readable(read(), (set) => {
    let current = read();
    set(current);
    return client.subscribe(() => {
      const next = read();
      if (isSame(current, next)) return;
      current = next;
      set(next);
    });
  });
}

export function flag(name: string): Readable<boolean> {
  const client = getToggleCtrl();
  return clientStore(client, () => client.isEnabled(name), Object.is);
}

export function flags(): Readable<FlagMap> {
  const client = getToggleCtrl();
  return clientStore(
    client,
    () => client.getAll(),
    (a, b) => JSON.stringify(a) === JSON.stringify(b),
  );
}

export function status(): Readable<ToggleCtrlClient["status"]> {
  const client = getToggleCtrl();
  return clientStore(client, () => client.status, Object.is);
}
