import {
  Directive,
  Input,
  TemplateRef,
  ViewContainerRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from "@angular/core";

import { ToggleCtrlService } from "./service";

@Directive({ selector: "[tcFeature]" })
export class TcFeatureDirective {
  private readonly service = inject(ToggleCtrlService);
  private readonly container = inject(ViewContainerRef);
  private readonly template = inject(TemplateRef<unknown>);

  private readonly name = signal("");
  private readonly elseTemplate = signal<TemplateRef<unknown> | null>(null);
  private readonly enabled = computed(() => this.service.flag(this.name())());

  @Input({ required: true })
  set tcFeature(name: string) {
    this.name.set(name);
  }

  @Input()
  set tcFeatureElse(template: TemplateRef<unknown> | null) {
    this.elseTemplate.set(template);
  }

  constructor() {
    effect(() => {
      const template = this.enabled() ? this.template : this.elseTemplate();
      untracked(() => {
        this.container.clear();
        if (template) this.container.createEmbeddedView(template);
      });
    });
  }
}
