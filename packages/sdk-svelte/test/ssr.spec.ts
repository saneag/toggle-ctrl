import { createClient } from "@toggle-ctrl/js";
import { render } from "svelte/server";
import { describe, expect, it } from "vitest";

import Flags from "./flags.svelte";

describe("server rendering", () => {
  it("renders bootstrap values on the server", () => {
    const client = createClient({ defaults: { a: false }, bootstrap: { a: true } });
    const { body } = render(Flags, { props: { client } });
    expect(body).toContain('true local {"a":true}');
  });
});
