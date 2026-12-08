import type { ToggleCtrlClient } from "@toggle-ctrl/js";
import { inject } from "vue";
import type { InjectionKey, Plugin } from "vue";

import type { ToggleCtrlPluginOptions } from "./types.js";

const clientKey: InjectionKey<ToggleCtrlClient> = Symbol("toggle-ctrl");

export const ToggleCtrlPlugin: Plugin<[ToggleCtrlPluginOptions]> = {
  install(app, options) {
    app.provide(clientKey, options.client);
  },
};

export function useClient(composableName: string): ToggleCtrlClient {
  const client = inject(clientKey, null);
  if (!client) throw new Error(`${composableName} must be used after app.use(ToggleCtrlPlugin)`);
  return client;
}
