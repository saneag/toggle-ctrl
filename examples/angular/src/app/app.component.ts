import { Component, inject } from "@angular/core";
import { TcFeatureDirective, ToggleCtrlService } from "@toggle-ctrl/angular";

@Component({
  selector: "app-root",
  imports: [TcFeatureDirective],
  template: `
    <main>
      <h1>Checkout</h1>
      <p>Status: {{ flags.status() }}</p>
      <p *tcFeature="'new-checkout'; else oldCheckout">New checkout</p>
      <ng-template #oldCheckout><p>Old checkout</p></ng-template>
      <button (click)="toggle()">Turn new-checkout {{ isNew() ? "off" : "on" }}</button>
    </main>
  `,
})
export class AppComponent {
  protected readonly flags = inject(ToggleCtrlService);
  protected readonly isNew = this.flags.flag("new-checkout");

  protected toggle(): void {
    this.flags.client.overrides.set("new-checkout", !this.isNew());
  }
}
