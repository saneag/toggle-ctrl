import type { ToggleCtrlClient } from "@toggle-ctrl/js";
import { getContext, setContext } from "svelte";

const contextKey = Symbol("toggle-ctrl");

export function setToggleCtrl(client: ToggleCtrlClient): void {
  setContext(contextKey, client);
}

export function getToggleCtrl(): ToggleCtrlClient {
  const client = getContext<ToggleCtrlClient | undefined>(contextKey);
  if (!client) throw new Error("setToggleCtrl must be called in a parent component first");
  return client;
}
