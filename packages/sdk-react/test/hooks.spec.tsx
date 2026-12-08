import { StrictMode } from "react";

import { act, render, screen } from "@testing-library/react";
import { createClient } from "@toggle-ctrl/js";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ToggleCtrlProvider,
  useFlag,
  useFlagDetails,
  useFlags,
  useToggleCtrl,
  useToggleCtrlStatus,
} from "../src/index.js";
import { createTestClient, flagsResponse } from "./helpers.js";

afterEach(() => vi.restoreAllMocks());

function renderCounter() {
  return vi.fn();
}

describe("hooks", () => {
  it("updates after the fetch completes", async () => {
    const client = createTestClient(async () => flagsResponse({ a: true }));
    function View() {
      const { status, isReady } = useToggleCtrlStatus();
      return (
        <p>
          {String(useFlag("a"))} {status} {String(isReady)}
        </p>
      );
    }
    render(
      <ToggleCtrlProvider client={client}>
        <View />
      </ToggleCtrlProvider>,
    );
    expect(screen.getByText("false loading false")).toBeTruthy();
    await act(() => client.ready());
    expect(screen.getByText("true ready true")).toBeTruthy();
  });

  it("re-renders only the component whose flag changed", () => {
    const client = createClient({ defaults: { a: false, b: false } });
    const renderA = renderCounter();
    const renderB = renderCounter();
    function A() {
      renderA();
      return <p>a:{String(useFlag("a"))}</p>;
    }
    function B() {
      renderB();
      return <p>b:{String(useFlag("b"))}</p>;
    }
    render(
      <ToggleCtrlProvider client={client}>
        <A />
        <B />
      </ToggleCtrlProvider>,
    );
    act(() => client.overrides.set("a", true));
    expect(screen.getByText("a:true")).toBeTruthy();
    expect(renderA).toHaveBeenCalledTimes(2);
    expect(renderB).toHaveBeenCalledTimes(1);
  });

  it("propagates overrides to useFlags and useFlagDetails", () => {
    const client = createClient({ defaults: { a: false } });
    function View() {
      const flags = useFlags();
      const details = useFlagDetails("a");
      return (
        <p>
          {JSON.stringify(flags)} {details.source}
        </p>
      );
    }
    render(
      <ToggleCtrlProvider client={client}>
        <View />
      </ToggleCtrlProvider>,
    );
    expect(screen.getByText('{"a":false} default')).toBeTruthy();
    act(() => client.overrides.set("a", true));
    expect(screen.getByText('{"a":true} override')).toBeTruthy();
  });

  it("calls identify when the user prop changes, not on first render", () => {
    const client = createClient({ defaults: {} });
    const identify = vi.spyOn(client, "identify").mockResolvedValue();
    const tree = (key: string) => (
      <ToggleCtrlProvider client={client} user={{ key }}>
        <p>child</p>
      </ToggleCtrlProvider>
    );
    const { rerender } = render(tree("user-1"));
    expect(identify).not.toHaveBeenCalled();
    rerender(tree("user-2"));
    expect(identify).toHaveBeenCalledWith({ key: "user-2" });
  });

  it("creates a client from options and destroys it on unmount", async () => {
    let seen: ReturnType<typeof useToggleCtrl> | undefined;
    function View() {
      seen = useToggleCtrl();
      return <p>{String(useFlag("a"))}</p>;
    }
    const { unmount } = render(
      <StrictMode>
        <ToggleCtrlProvider options={{ defaults: { a: true } }}>
          <View />
        </ToggleCtrlProvider>
      </StrictMode>,
    );
    expect(screen.getByText("true")).toBeTruthy();
    const destroy = vi.spyOn(seen!, "destroy");
    act(() => seen!.overrides.set("a", false));
    expect(screen.getByText("false")).toBeTruthy();
    unmount();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it("throws a clear error outside the provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    function View() {
      return <p>{String(useFlag("a"))}</p>;
    }
    expect(() => render(<View />)).toThrow("useFlag must be used inside ToggleCtrlProvider");
  });
});
