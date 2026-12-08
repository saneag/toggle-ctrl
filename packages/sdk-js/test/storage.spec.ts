import { afterEach, describe, expect, it, vi } from "vitest";

import { localStorageAdapter, memoryStorage, readJson, writeJson } from "../src/storage.js";

afterEach(() => vi.unstubAllGlobals());

describe("memoryStorage", () => {
  it("stores, reads, and removes values", () => {
    const storage = memoryStorage();
    storage.setItem("a", "1");
    expect(storage.getItem("a")).toBe("1");
    storage.removeItem("a");
    expect(storage.getItem("a")).toBeNull();
  });
});

describe("localStorageAdapter", () => {
  it("uses memory when localStorage throws", () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    });
    const storage = localStorageAdapter();
    storage.setItem("a", "1");
    expect(storage.getItem("a")).toBe("1");
  });

  it("keeps working in memory after a quota error", () => {
    vi.stubGlobal("window", {});
    const real = new Map<string, string>();
    let full = false;
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => real.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (full) throw new Error("quota");
        real.set(key, value);
      },
      removeItem: (key: string) => real.delete(key),
    });
    const storage = localStorageAdapter();
    full = true;
    expect(() => storage.setItem("b", "2")).not.toThrow();
  });
});

describe("localStorageAdapter outside a browser", () => {
  it("never touches localStorage", () => {
    const getter = vi.fn();
    vi.stubGlobal("localStorage", { getItem: getter, setItem: getter, removeItem: getter });
    const storage = localStorageAdapter();
    storage.setItem("a", "1");
    expect(getter).not.toHaveBeenCalled();
    expect(storage.getItem("a")).toBe("1");
  });
});

describe("json helpers", () => {
  it("round trips values and ignores corrupt or failing storage", async () => {
    const storage = memoryStorage();
    await writeJson(storage, "k", { a: 1 });
    expect(await readJson(storage, "k")).toEqual({ a: 1 });
    storage.setItem("bad", "{oops");
    expect(await readJson(storage, "bad")).toBeUndefined();
    expect(await readJson(storage, "missing")).toBeUndefined();
    const broken = {
      getItem: () => Promise.reject(new Error("x")),
      setItem: () => Promise.reject(new Error("x")),
      removeItem: () => undefined,
    };
    expect(await readJson(broken, "k")).toBeUndefined();
    await expect(writeJson(broken, "k", 1)).resolves.toBeUndefined();
  });
});
