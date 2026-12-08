import { render, screen } from "@testing-library/svelte";
import { createClient } from "@toggle-ctrl/js";
import { afterEach, describe, expect, it, vi } from "vitest";

import Flags from "./flags.svelte";
import { createTestClient, flagsResponse } from "./helpers.js";
import Orphan from "./orphan.svelte";

afterEach(() => vi.restoreAllMocks());

describe("stores", () => {
  it("updates after the fetch completes", async () => {
    const client = createTestClient(async () => flagsResponse({ a: true }));
    render(Flags, { client });
    expect(screen.getByText('false loading {"a":false,"b":false}')).toBeTruthy();
    await client.ready();
    expect(await screen.findByText('true ready {"a":true,"b":false}')).toBeTruthy();
  });

  it("propagates overrides", async () => {
    const client = createClient({ defaults: { a: false } });
    render(Flags, { client });
    expect(screen.getByText(/^false/)).toBeTruthy();
    client.overrides.set("a", true);
    expect(await screen.findByText(/^true/)).toBeTruthy();
  });

  it("stops listening to the client when the component unmounts", () => {
    const client = createClient({ defaults: { a: false } });
    const unsubscribe = vi.fn();
    vi.spyOn(client, "subscribe").mockImplementation(() => unsubscribe);
    const { unmount } = render(Flags, { client });
    expect(unsubscribe).not.toHaveBeenCalled();
    unmount();
    expect(unsubscribe).toHaveBeenCalledTimes(3);
  });

  it("throws a clear error without setToggleCtrl", () => {
    expect(() => render(Orphan)).toThrow("setToggleCtrl must be called in a parent component");
  });
});
