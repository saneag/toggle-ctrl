import { InjectionToken } from "@angular/core";
import type { ToggleCtrlClient } from "@toggle-ctrl/js";

export const TOGGLE_CTRL_CLIENT = new InjectionToken<ToggleCtrlClient>("TOGGLE_CTRL_CLIENT", {
  factory: () => {
    throw new Error("ToggleCtrlService needs provideToggleCtrl(client) in the app providers");
  },
});
