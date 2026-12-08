import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";

import { act } from "@testing-library/react";
import { createClient } from "@toggle-ctrl/js";
import { describe, expect, it, vi } from "vitest";

import { Feature, ToggleCtrlProvider, useFlag } from "../src/index.js";

function Page() {
  return (
    <main>
      <p>{useFlag("new-checkout") ? "new checkout" : "old checkout"}</p>
      <Feature name="banner" fallback={<span>no banner</span>}>
        <span>banner</span>
      </Feature>
    </main>
  );
}

function App() {
  const client = createClient({
    defaults: { "new-checkout": false, banner: false },
    bootstrap: { "new-checkout": true },
  });
  return (
    <ToggleCtrlProvider client={client}>
      <Page />
    </ToggleCtrlProvider>
  );
}

describe("server rendering", () => {
  it("hydrates bootstrap values without a mismatch", async () => {
    const html = renderToString(<App />);
    expect(html).toContain("new checkout");
    expect(html).toContain("no banner");

    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.append(container);
    await act(async () => {
      hydrateRoot(container, <App />);
    });
    expect(errors).not.toHaveBeenCalled();
    expect(container.textContent).toBe("new checkoutno banner");
    errors.mockRestore();
  });
});
