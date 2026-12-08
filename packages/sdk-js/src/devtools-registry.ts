import type { DevtoolsEntry, Logger } from "./types.js";

export const clientsChangedEvent = "toggle-ctrl:clients";

type Registry = { clients: DevtoolsEntry[] };

function getRegistry(): Registry {
  const root = globalThis as { __TOGGLE_CTRL__?: Registry };
  root.__TOGGLE_CTRL__ ??= { clients: [] };
  return root.__TOGGLE_CTRL__;
}

export function getClients(): DevtoolsEntry[] {
  return getRegistry().clients;
}

export function isDevtoolsSwitchOn(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const value = window.localStorage.getItem("toggleCtrlDevtools");
    return value === "true" || value === "1";
  } catch {
    return false;
  }
}

export function registerClient(entry: DevtoolsEntry): () => void {
  const registry = getRegistry();
  registry.clients.push(entry);
  window.dispatchEvent(new Event(clientsChangedEvent));
  return () => {
    registry.clients = registry.clients.filter((item) => item !== entry);
    window.dispatchEvent(new Event(clientsChangedEvent));
  };
}

// A failed import (for example a strict CSP) must never break the app.
export function loadDevtools(logger: Logger): void {
  import("./devtools/index.js")
    .then((module) => module.mountDevtools())
    .catch((error) => {
      logger.warn("[toggle-ctrl] Could not load the devtools overlay.", error);
    });
}
