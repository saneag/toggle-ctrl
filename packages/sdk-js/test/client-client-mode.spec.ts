import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createClient } from "../src/client.js";
import { retryDelayMs } from "../src/http.js";
import { storageKeys } from "../src/keys.js";
import { memoryStorage } from "../src/storage.js";
import { clientKey, fakeLogger, flagsResponse, jsonResponse } from "./helpers.js";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const keyId = "AbCdEfGhIjKl";

describe("client mode", () => {
  it("fetches flags for the user with the bearer key", async () => {
    const fetchFunction = vi.fn().mockResolvedValue(flagsResponse({ "new-checkout": true }));
    const client = createClient({
      key: clientKey,
      user: { key: "user-1", attributes: { country: "US" } },
      baseUrl: "https://api.test/api/",
      fetch: fetchFunction,
      storage: memoryStorage(),
    });
    expect(client.status).toBe("loading");
    await client.ready();
    expect(client.status).toBe("ready");
    expect(client.isEnabled("new-checkout")).toBe(true);
    expect(client.getDetails("new-checkout").source).toBe("server");

    const [url, init] = fetchFunction.mock.calls[0]!;
    expect(url).toBe("https://api.test/api/sdk/v1/flags");
    expect(init.headers.Authorization).toBe(`Bearer ${clientKey}`);
    expect(JSON.parse(init.body)).toEqual({
      user: { key: "user-1", attributes: { country: "US" } },
    });
  });

  it("generates a stable anonymous key and stores it", async () => {
    const storage = memoryStorage();
    const fetchFunction = vi.fn().mockImplementation(async () => flagsResponse({}));
    await createClient({ key: clientKey, fetch: fetchFunction, storage }).ready();
    await createClient({ key: clientKey, fetch: fetchFunction, storage }).ready();
    const first = JSON.parse(fetchFunction.mock.calls[0]![1].body).user.key;
    const second = JSON.parse(fetchFunction.mock.calls[1]![1].body).user.key;
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(second).toBe(first);
  });

  it("saves the cache without the plain user key and uses it when the fetch fails", async () => {
    const storage = memoryStorage();
    const ok = vi.fn().mockResolvedValue(flagsResponse({ a: true }));
    await createClient({ key: clientKey, user: { key: "user-1" }, fetch: ok, storage }).ready();
    const stored = storage.getItem(storageKeys.environment(keyId));
    expect(stored).toContain("EnvPublicId01");
    expect(JSON.stringify([...Object.values(storage)])).not.toContain("user-1");

    const logger = fakeLogger();
    const down = vi.fn().mockResolvedValue(jsonResponse(401, { error: {} }));
    const client = createClient({
      key: clientKey,
      user: { key: "user-1" },
      fetch: down,
      storage,
      logger,
    });
    await client.ready();
    expect(client.status).toBe("stale");
    expect(client.getDetails("a")).toEqual({ value: true, source: "cache" });
    expect(down).toHaveBeenCalledTimes(1);
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it("does not use another user's cache", async () => {
    const storage = memoryStorage();
    await createClient({
      key: clientKey,
      user: { key: "user-1" },
      fetch: vi.fn().mockResolvedValue(flagsResponse({ a: true })),
      storage,
    }).ready();
    const client = createClient({
      key: clientKey,
      user: { key: "user-2" },
      fetch: vi.fn().mockResolvedValue(jsonResponse(401)),
      storage,
      logger: fakeLogger(),
    });
    await client.ready();
    expect(client.status).toBe("error");
    expect(client.isEnabled("a")).toBe(false);
  });

  it("reports error without a cache and falls back to defaults", async () => {
    const client = createClient({
      key: clientKey,
      defaults: { a: true },
      fetch: vi.fn().mockResolvedValue(jsonResponse(403)),
      storage: memoryStorage(),
      logger: fakeLogger(),
    });
    await client.ready();
    expect(client.status).toBe("error");
    expect(client.getDetails("a")).toEqual({ value: true, source: "default" });
  });

  it("retries once on a network error", async () => {
    const fetchFunction = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(flagsResponse({ a: true }));
    const client = createClient({ key: clientKey, fetch: fetchFunction, storage: memoryStorage() });
    await vi.advanceTimersByTimeAsync(retryDelayMs);
    await client.ready();
    expect(fetchFunction).toHaveBeenCalledTimes(2);
    expect(client.status).toBe("ready");
  });

  it("resolves ready() on timeout without rejecting", async () => {
    const never = vi.fn(() => new Promise<Response>(() => undefined));
    const client = createClient({
      key: clientKey,
      timeoutMs: 1000,
      fetch: never,
      storage: memoryStorage(),
    });
    let done = false;
    void client.ready().then(() => (done = true));
    await vi.advanceTimersByTimeAsync(999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
    expect(client.status).toBe("loading");
  });

  it("applies bootstrap immediately", () => {
    const client = createClient({
      key: clientKey,
      bootstrap: { a: true },
      fetch: vi.fn(() => new Promise<Response>(() => undefined)),
      storage: memoryStorage(),
    });
    expect(client.isEnabled("a")).toBe(true);
  });

  it("identify refetches for the new user and notifies", async () => {
    const fetchFunction = vi
      .fn()
      .mockResolvedValueOnce(flagsResponse({ a: false }))
      .mockResolvedValueOnce(flagsResponse({ a: true }));
    const client = createClient({
      key: clientKey,
      user: { key: "user-1" },
      fetch: fetchFunction,
      storage: memoryStorage(),
    });
    await client.ready();
    const listener = vi.fn();
    client.subscribe(listener);
    await client.identify({ key: "user-2" });
    expect(JSON.parse(fetchFunction.mock.calls[1]![1].body).user.key).toBe("user-2");
    expect(client.isEnabled("a")).toBe(true);
    expect(listener).toHaveBeenCalled();
  });

  it("refresh fetches again", async () => {
    const fetchFunction = vi
      .fn()
      .mockResolvedValueOnce(flagsResponse({ a: false }))
      .mockResolvedValueOnce(flagsResponse({ a: true }));
    const client = createClient({ key: clientKey, fetch: fetchFunction, storage: memoryStorage() });
    await client.ready();
    await client.refresh();
    expect(client.isEnabled("a")).toBe(true);
  });

  it("keeps overrides above server values, per environment", async () => {
    const storage = memoryStorage();
    const fetchFunction = vi.fn().mockResolvedValue(flagsResponse({ a: false }));
    const client = createClient({ key: clientKey, fetch: fetchFunction, storage });
    await client.ready();
    client.overrides.set("a", true);
    expect(client.getDetails("a").source).toBe("override");
    await vi.advanceTimersByTimeAsync(0);
    expect(storage.getItem(storageKeys.overrides("EnvPublicId01"))).toBe('{"a":true}');
    const other = createClient({
      key: clientKey,
      fetch: vi.fn().mockResolvedValue(flagsResponse({ a: false })),
      storage,
    });
    await other.ready();
    expect(other.isEnabled("a")).toBe(true);
  });

  it("keeps an override set before the first response across reloads", async () => {
    const storage = memoryStorage();
    const client = createClient({
      key: clientKey,
      fetch: vi.fn().mockResolvedValue(flagsResponse({ a: false })),
      storage,
    });
    client.overrides.set("a", true);
    await client.ready();
    const reloaded = createClient({
      key: clientKey,
      fetch: vi.fn().mockResolvedValue(flagsResponse({ a: false })),
      storage,
    });
    await reloaded.ready();
    expect(reloaded.getDetails("a").source).toBe("override");
  });

  it("still works when storage always fails", async () => {
    const broken = {
      getItem: () => Promise.reject(new Error("x")),
      setItem: () => Promise.reject(new Error("x")),
      removeItem: () => undefined,
    };
    const client = createClient({
      key: clientKey,
      fetch: vi.fn().mockResolvedValue(flagsResponse({ a: true })),
      storage: broken,
    });
    await client.ready();
    expect(client.isEnabled("a")).toBe(true);
  });
});
