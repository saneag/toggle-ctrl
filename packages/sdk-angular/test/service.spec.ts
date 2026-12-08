import { NgZone, provideZoneChangeDetection, provideZonelessChangeDetection } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { createClient } from "@toggle-ctrl/js";
import { describe, expect, it, vi } from "vitest";

import { ToggleCtrlService, provideToggleCtrl } from "../src/index";

function setup() {
  const client = createClient({ defaults: { "new-checkout": false, other: false } });
  TestBed.configureTestingModule({ providers: [provideToggleCtrl(client)] });
  return { client, service: TestBed.inject(ToggleCtrlService) };
}

describe("ToggleCtrlService", () => {
  it("exposes the client", () => {
    const { client, service } = setup();
    expect(service.client).toBe(client);
  });

  it("updates the flag signal on override and clear", () => {
    const { client, service } = setup();
    const isNew = service.flag("new-checkout");
    expect(isNew()).toBe(false);
    client.overrides.set("new-checkout", true);
    expect(isNew()).toBe(true);
    client.overrides.clear("new-checkout");
    expect(isNew()).toBe(false);
  });

  it("returns the same signal for the same flag name", () => {
    const { service } = setup();
    expect(service.flag("new-checkout")).toBe(service.flag("new-checkout"));
  });

  it("updates the flags signal", () => {
    const { client, service } = setup();
    const flags = service.flags();
    expect(flags()).toEqual({ "new-checkout": false, other: false });
    client.overrides.set("other", true);
    expect(flags()).toEqual({ "new-checkout": false, other: true });
  });

  it("reads the client status", () => {
    const { service } = setup();
    expect(service.status()).toBe("local");
  });

  it("unsubscribes from the client when the injector is destroyed", () => {
    const client = createClient({ defaults: { "new-checkout": false } });
    const unsubscribe = vi.fn();
    vi.spyOn(client, "subscribe").mockReturnValue(unsubscribe);
    TestBed.configureTestingModule({ providers: [provideToggleCtrl(client)] });
    TestBed.inject(ToggleCtrlService);
    TestBed.resetTestingModule();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("throws a helpful error without provideToggleCtrl", () => {
    TestBed.configureTestingModule({ providers: [ToggleCtrlService] });
    expect(() => TestBed.inject(ToggleCtrlService)).toThrow(/provideToggleCtrl/);
  });

  it("emits the current value and each change from flag$", () => {
    const { client, service } = setup();
    const values: boolean[] = [];
    const subscription = service.flag$("new-checkout").subscribe((value) => values.push(value));
    client.overrides.set("new-checkout", true);
    client.overrides.set("other", true);
    client.overrides.clear("new-checkout");
    subscription.unsubscribe();
    client.overrides.set("new-checkout", true);
    expect(values).toEqual([false, true, false]);
  });

  it("stops listening to the client when flag$ is unsubscribed", () => {
    const client = createClient({ defaults: { "new-checkout": false } });
    const unsubscribeFlag = vi.fn();
    const subscribe = client.subscribe.bind(client);
    vi.spyOn(client, "subscribe")
      .mockImplementationOnce(subscribe)
      .mockReturnValueOnce(unsubscribeFlag);
    TestBed.configureTestingModule({ providers: [provideToggleCtrl(client)] });
    TestBed.inject(ToggleCtrlService).flag$("new-checkout").subscribe().unsubscribe();
    expect(unsubscribeFlag).toHaveBeenCalledTimes(1);
  });

  it("delivers changes inside the Angular zone when zone.js is used", () => {
    const client = createClient({ defaults: { "new-checkout": false } });
    TestBed.configureTestingModule({
      providers: [provideZoneChangeDetection(), provideToggleCtrl(client)],
    });
    const service = TestBed.inject(ToggleCtrlService);
    const zone = TestBed.inject(NgZone);
    const inZone: boolean[] = [];
    service.flag$("new-checkout").subscribe(() => inZone.push(NgZone.isInAngularZone()));
    inZone.length = 0;
    zone.runOutsideAngular(() => client.overrides.set("new-checkout", true));
    expect(inZone).toEqual([true]);
    expect(service.flag("new-checkout")()).toBe(true);
  });

  it("works without zone.js change detection", () => {
    const client = createClient({ defaults: { "new-checkout": false } });
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideToggleCtrl(client)],
    });
    const service = TestBed.inject(ToggleCtrlService);
    const isNew = service.flag("new-checkout");
    client.overrides.set("new-checkout", true);
    expect(isNew()).toBe(true);
  });
});
