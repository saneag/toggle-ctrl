import type { EnvironmentProviders } from "@angular/core";
import { makeEnvironmentProviders } from "@angular/core";
import type { ToggleCtrlClient } from "@toggle-ctrl/js";

import { ToggleCtrlService } from "./service";
import { TOGGLE_CTRL_CLIENT } from "./tokens";

export function provideToggleCtrl(client: ToggleCtrlClient): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: TOGGLE_CTRL_CLIENT, useValue: client },
    ToggleCtrlService,
  ]);
}
