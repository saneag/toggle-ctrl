import { act, render, screen } from "@testing-library/react";
import { createClient } from "@toggle-ctrl/js";
import { describe, expect, it } from "vitest";

import { Feature, ToggleCtrlProvider } from "../src/index.js";

describe("Feature", () => {
  it("renders children when on and the fallback when off", () => {
    const client = createClient({ defaults: { "new-checkout": false } });
    render(
      <ToggleCtrlProvider client={client}>
        <Feature name="new-checkout" fallback={<p>old</p>}>
          <p>new</p>
        </Feature>
      </ToggleCtrlProvider>,
    );
    expect(screen.getByText("old")).toBeTruthy();
    act(() => client.overrides.set("new-checkout", true));
    expect(screen.getByText("new")).toBeTruthy();
    expect(screen.queryByText("old")).toBeNull();
  });
});
