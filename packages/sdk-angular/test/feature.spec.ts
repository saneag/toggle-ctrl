import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { createClient } from "@toggle-ctrl/js";
import { describe, expect, it } from "vitest";

import { TcFeatureDirective, provideToggleCtrl } from "../src/index";

@Component({
  selector: "tc-test-host",
  imports: [TcFeatureDirective],
  template: ` <p *tcFeature="name()">on</p> `,
})
class PlainHostComponent {
  readonly name = signal("new-checkout");
}

@Component({
  selector: "tc-test-else-host",
  imports: [TcFeatureDirective],
  template: `
    <p *tcFeature="'new-checkout'; else oldCheckout">new</p>
    <ng-template #oldCheckout><p>old</p></ng-template>
  `,
})
class ElseHostComponent {}

function setup<T>(component: new () => T) {
  const client = createClient({ defaults: { "new-checkout": false, other: true } });
  TestBed.configureTestingModule({ providers: [provideToggleCtrl(client)] });
  const fixture = TestBed.createComponent(component);
  fixture.detectChanges();
  const text = () => (fixture.nativeElement as HTMLElement).textContent?.trim();
  const refresh = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
  };
  return { client, fixture, text, refresh };
}

describe("TcFeatureDirective", () => {
  it("renders nothing while the flag is off and shows content after it turns on", async () => {
    const { client, text, refresh } = setup(PlainHostComponent);
    expect(text()).toBe("");
    client.overrides.set("new-checkout", true);
    await refresh();
    expect(text()).toBe("on");
    client.overrides.clear("new-checkout");
    await refresh();
    expect(text()).toBe("");
  });

  it("shows the else template while the flag is off", async () => {
    const { client, text, refresh } = setup(ElseHostComponent);
    expect(text()).toBe("old");
    client.overrides.set("new-checkout", true);
    await refresh();
    expect(text()).toBe("new");
  });

  it("re-evaluates when the flag name changes", async () => {
    const { fixture, text, refresh } = setup(PlainHostComponent);
    expect(text()).toBe("");
    fixture.componentInstance.name.set("other");
    await refresh();
    expect(text()).toBe("on");
  });
});
