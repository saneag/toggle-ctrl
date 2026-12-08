// @vitest-environment node
import { createClient } from "@toggle-ctrl/js";
import { describe, expect, it, vi } from "vitest";
import { createSSRApp, defineComponent, h } from "vue";
import { renderToString } from "vue/server-renderer";

import { ToggleCtrlPlugin, useFlag } from "../src/index.js";

describe("server rendering", () => {
  it("renders bootstrap values and does not subscribe", async () => {
    const client = createClient({
      defaults: { "new-checkout": false },
      bootstrap: { "new-checkout": true },
    });
    const subscribe = vi.spyOn(client, "subscribe");
    const Page = defineComponent({
      setup() {
        const isNew = useFlag("new-checkout");
        return () => h("p", isNew.value ? "new checkout" : "old checkout");
      },
    });
    const app = createSSRApp(Page).use(ToggleCtrlPlugin, { client });
    expect(await renderToString(app)).toContain("new checkout");
    expect(subscribe).not.toHaveBeenCalled();
  });
});
