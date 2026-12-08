import type { ClientStatus, ToggleCtrlClient } from "@toggle-ctrl/js";
import type { ComputedRef, Ref } from "vue";

export type ToggleCtrlPluginOptions = {
  client: ToggleCtrlClient;
};

export type ToggleCtrlStatus = {
  status: Readonly<Ref<ClientStatus>>;
  isReady: ComputedRef<boolean>;
};
