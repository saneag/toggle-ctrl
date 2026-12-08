import { afterEach, describe, expect, it, vi } from "vitest";

import { createClient } from "../src/client.js";
import { memoryStorage } from "../src/storage.js";
import { fakeLogger, serverKey } from "./helpers.js";

afterEach(() => vi.unstubAllGlobals());

describe("local mode", () => {
  it("never calls the network and returns defaults", async () => {
    const fetchFunction = vi.fn();
    const client = createClient({
      defaults: { "dark-mode": true, "new-checkout": false },
      fetch: fetchFunction,
      storage: memoryStorage(),
    });
    await client.ready();
    expect(client.status).toBe("local");
    expect(client.isEnabled("dark-mode")).toBe(true);
    expect(client.isEnabled("new-checkout")).toBe(false);
    expect(client.getAll()).toEqual({ "dark-mode": true, "new-checkout": false });
    expect(client.getDetails("dark-mode")).toEqual({ value: true, source: "default" });
    expect(fetchFunction).not.toHaveBeenCalled();
  });

  it("returns false and warns once for a missing flag", async () => {
    const logger = fakeLogger();
    const client = createClient({ logger, storage: memoryStorage() });
    await client.ready();
    expect(client.getDetails("ghost")).toEqual({ value: false, source: "missing" });
    client.isEnabled("ghost");
    expect(logger.warn).toHaveBeenCalledTimes(1);
    expect(logger.warn.mock.calls[0]![0]).toContain("ghost");
  });

  it("applies overrides, notifies subscribers, and persists them", async () => {
    const storage = memoryStorage();
    const client = createClient({ defaults: { a: false }, storage });
    await client.ready();
    const listener = vi.fn();
    const off = client.subscribe(listener);
    client.overrides.set("a", true);
    expect(client.getDetails("a")).toEqual({ value: true, source: "override" });
    expect(listener).toHaveBeenCalledTimes(1);

    const second = createClient({ defaults: { a: false }, storage });
    await second.ready();
    expect(second.isEnabled("a")).toBe(true);

    client.overrides.clear("a");
    expect(client.isEnabled("a")).toBe(false);
    client.overrides.set("a", true);
    client.overrides.clearAll();
    expect(client.isEnabled("a")).toBe(false);
    off();
    client.overrides.set("a", true);
    expect(listener).toHaveBeenCalledTimes(4);
  });

  it("does not let a throwing subscriber break the client", async () => {
    const client = createClient({ logger: fakeLogger(), storage: memoryStorage() });
    await client.ready();
    client.subscribe(() => {
      throw new Error("boom");
    });
    expect(() => client.overrides.set("a", true)).not.toThrow();
  });

  it("refresh and identify do nothing", async () => {
    const fetchFunction = vi.fn();
    const client = createClient({ fetch: fetchFunction, storage: memoryStorage() });
    await client.refresh();
    await client.identify({ key: "u" });
    expect(fetchFunction).not.toHaveBeenCalled();
  });

  it("falls back to local mode for a server key in a browser and sends nothing", async () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("document", {});
    const logger = fakeLogger();
    const fetchFunction = vi.fn();
    const client = createClient({
      key: serverKey,
      fetch: fetchFunction,
      logger,
      storage: memoryStorage(),
    });
    await client.ready();
    expect(client.status).toBe("local");
    expect(fetchFunction).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it("falls back to local mode for an unknown key format", () => {
    const logger = fakeLogger();
    const client = createClient({ key: "nope", logger, storage: memoryStorage() });
    expect(client.status).toBe("local");
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it("stops notifying after destroy", async () => {
    const client = createClient({ storage: memoryStorage() });
    await client.ready();
    const listener = vi.fn();
    client.subscribe(listener);
    client.destroy();
    client.overrides.set("a", true);
    expect(listener).not.toHaveBeenCalled();
  });
});
