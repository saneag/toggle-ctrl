import { createClient } from "@toggle-ctrl/js";
import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick } from "vue";

import {
  ToggleCtrlPlugin,
  useFlag,
  useFlags,
  useToggleCtrl,
  useToggleCtrlStatus,
} from "../src/index.js";
import { createTestClient, flagsResponse } from "./helpers.js";

afterEach(() => vi.restoreAllMocks());

describe("composables", () => {
  it("updates after the fetch completes", async () => {
    const client = createTestClient(async () => flagsResponse({ a: true }));
    const View = defineComponent({
      setup() {
        const a = useFlag("a");
        const { status, isReady } = useToggleCtrlStatus();
        return () => h("p", `${a.value} ${status.value} ${isReady.value}`);
      },
    });
    const wrapper = mount(View, { global: { plugins: [[ToggleCtrlPlugin, { client }]] } });
    expect(wrapper.text()).toBe("false loading false");
    await client.ready();
    await nextTick();
    expect(wrapper.text()).toBe("true ready true");
  });

  it("propagates overrides to useFlag and useFlags", async () => {
    const client = createClient({ defaults: { a: false } });
    const View = defineComponent({
      setup() {
        const a = useFlag("a");
        const all = useFlags();
        return () => h("p", `${a.value} ${JSON.stringify(all.value)}`);
      },
    });
    const wrapper = mount(View, { global: { plugins: [[ToggleCtrlPlugin, { client }]] } });
    expect(wrapper.text()).toBe('false {"a":false}');
    client.overrides.set("a", true);
    await nextTick();
    expect(wrapper.text()).toBe('true {"a":true}');
  });

  it("returns the installed client", () => {
    const client = createClient({ defaults: {} });
    let seen: unknown;
    const View = defineComponent({
      setup() {
        seen = useToggleCtrl();
        return () => h("p");
      },
    });
    mount(View, { global: { plugins: [[ToggleCtrlPlugin, { client }]] } });
    expect(seen).toBe(client);
  });

  it("unsubscribes when the component unmounts", () => {
    const client = createClient({ defaults: { a: false } });
    const unsubscribe = vi.fn();
    vi.spyOn(client, "subscribe").mockReturnValue(unsubscribe);
    const View = defineComponent({
      setup() {
        useFlag("a");
        return () => h("p");
      },
    });
    const wrapper = mount(View, { global: { plugins: [[ToggleCtrlPlugin, { client }]] } });
    expect(unsubscribe).not.toHaveBeenCalled();
    wrapper.unmount();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("throws a clear error without the plugin", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const View = defineComponent({
      setup() {
        useFlag("a");
        return () => h("p");
      },
    });
    expect(() => mount(View)).toThrow("useFlag must be used after app.use(ToggleCtrlPlugin)");
  });
});
