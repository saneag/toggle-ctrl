import type { OnDestroy, Signal } from "@angular/core";
import { Injectable, NgZone, computed, inject, signal } from "@angular/core";
import type { ClientStatus, FlagMap } from "@toggle-ctrl/js";

import { TOGGLE_CTRL_CLIENT } from "./tokens";

@Injectable()
export class ToggleCtrlService implements OnDestroy {
  readonly client = inject(TOGGLE_CTRL_CLIENT);
  private readonly zone = inject(NgZone);

  // Bumped on every client change; the computed signals below re-read the client when it changes.
  private readonly version = signal(0);
  private readonly flagSignals = new Map<string, Signal<boolean>>();
  private readonly unsubscribe = this.client.subscribe(() => {
    this.zone.run(() => this.version.update((value) => value + 1));
  });

  readonly status: Signal<ClientStatus> = computed(() => {
    this.version();
    return this.client.status;
  });

  flag(name: string): Signal<boolean> {
    let flagSignal = this.flagSignals.get(name);
    if (!flagSignal) {
      flagSignal = computed(() => {
        this.version();
        return this.client.isEnabled(name);
      });
      this.flagSignals.set(name, flagSignal);
    }
    return flagSignal;
  }

  flags(): Signal<FlagMap> {
    return computed(() => {
      this.version();
      return this.client.getAll();
    });
  }

  ngOnDestroy(): void {
    this.unsubscribe();
  }
}
