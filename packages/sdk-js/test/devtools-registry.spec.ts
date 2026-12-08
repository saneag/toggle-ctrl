// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createClient } from "../src/client.js";
import { getClients, isDevtoolsSwitchOn } from "../src/devtools-registry.js";
import { memoryStorage } from "../src/storage.js";
import {
  clientKey,
  fakeLogger,
  flagsResponse,
  installLocalStorage,
  jsonResponse,
} from "./helpers.js";

beforeEach(installLocalStorage);

afterEach(() => {
  window.localStorage.clear();
  delete (globalThis as { __TOGGLE_CTRL__?: unknown }).__TOGGLE_CTRL__;
  document.body.replaceChildren();
});

describe("console switch", () => {
  it.each([
    ["true", true],
    ["1", true],
    ["false", false],
    ["yes", false],
  ])("treats %s as %s", (value, expected) => {
    window.localStorage.setItem("toggleCtrlDevtools", value);
    expect(isDevtoolsSwitchOn()).toBe(expected);
  });

  it("is off when the key is missing", () => {
    expect(isDevtoolsSwitchOn()).toBe(false);
  });
});

describe("registry", () => {
  it("registers a client when the switch is on and removes it on destroy", () => {
    window.localStorage.setItem("toggleCtrlDevtools", "true");
    const client = createClient({ storage: memoryStorage() });
    expect(getClients()).toHaveLength(1);
    expect(getClients()[0]?.client).toBe(client);
    client.destroy();
    expect(getClients()).toHaveLength(0);
  });

  it("does nothing when the switch is off", () => {
    createClient({ storage: memoryStorage() });
    expect(getClients()).toHaveLength(0);
  });

  it("does nothing when devtools is false", () => {
    window.localStorage.setItem("toggleCtrlDevtools", "1");
    createClient({ devtools: false, storage: memoryStorage() });
    expect(getClients()).toHaveLength(0);
  });

  it("mounts one element for several clients", async () => {
    window.localStorage.setItem("toggleCtrlDevtools", "1");
    createClient({ storage: memoryStorage() });
    createClient({ storage: memoryStorage() });
    await vi.waitFor(() =>
      expect(document.querySelectorAll("toggle-ctrl-devtools")).toHaveLength(1),
    );
  });
});

describe("devtools entry", () => {
  it("describes the client after a fetch", async () => {
    window.localStorage.setItem("toggleCtrlDevtools", "1");
    const fetchFunction = vi.fn(async () => flagsResponse({ a: true }));
    const client = createClient({
      key: clientKey,
      defaults: { b: false },
      fetch: fetchFunction,
      storage: memoryStorage(),
    });
    await client.ready();
    client.overrides.set("c", true);
    const info = getClients()[0]!.info();
    expect(info.mode).toBe("client");
    expect(info.environmentName).toBe("Production");
    expect(info.overrideNames).toEqual(["c"]);
    expect([...info.knownNames].sort()).toEqual(["a", "b"]);
  });

  it("loads reasons without changing values", async () => {
    window.localStorage.setItem("toggleCtrlDevtools", "1");
    const fetchFunction = vi.fn(async (url: string) =>
      url.includes("reasons=true")
        ? jsonResponse(200, {
            environment: { id: "EnvPublicId01", name: "Production" },
            flags: { a: false },
            reasons: { a: { kind: "ROLLOUT" } },
            evaluatedAt: "2026-12-07T19:00:00.000Z",
          })
        : flagsResponse({ a: true }),
    );
    const client = createClient({ key: clientKey, fetch: fetchFunction, storage: memoryStorage() });
    await client.ready();
    expect(await getClients()[0]!.loadReasons()).toEqual({ a: "ROLLOUT" });
    expect(client.isEnabled("a")).toBe(true);
  });

  it("returns no reasons in local mode without a request", async () => {
    window.localStorage.setItem("toggleCtrlDevtools", "1");
    const fetchFunction = vi.fn();
    createClient({ fetch: fetchFunction, logger: fakeLogger(), storage: memoryStorage() });
    expect(await getClients()[0]!.loadReasons()).toEqual({});
    expect(fetchFunction).not.toHaveBeenCalled();
  });
});
