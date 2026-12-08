import { describe, expect, it, vi } from "vitest";

import { createClient } from "../src/client.js";
import { storageKeys } from "../src/keys.js";
import { memoryStorage } from "../src/storage.js";
import { fakeLogger, jsonResponse, serverKey } from "./helpers.js";

const environment = { id: "EnvPublicId01", name: "Production" };
const toggles = [
  {
    id: "t1",
    name: "beta",
    enabled: true,
    targeting: {
      allowKeys: ["vip"],
      denyKeys: [],
      rules: [],
      defaultRollout: 0,
    },
  },
  { id: "t2", name: "open", enabled: true, targeting: null },
];

function rulesResponse() {
  return jsonResponse(
    200,
    { environment, version: 3, toggles },
    { ETag: '"env-EnvPublicId01-v3"' },
  );
}

describe("server mode", () => {
  it("downloads rules and evaluates locally per user", async () => {
    const fetchFunction = vi.fn().mockResolvedValue(rulesResponse());
    const client = createClient({ key: serverKey, fetch: fetchFunction, storage: memoryStorage() });
    await client.ready();
    expect(client.status).toBe("ready");
    expect(fetchFunction.mock.calls[0]![0]).toContain("/sdk/v1/rules");
    expect(client.isEnabled("beta", { key: "vip" })).toBe(true);
    expect(client.isEnabled("beta", { key: "someone" })).toBe(false);
    expect(client.getDetails("beta", { key: "vip" })).toEqual({
      value: true,
      source: "server",
      reason: { kind: "ALLOW_LIST" },
    });
    expect(client.getAll({ key: "vip" })).toEqual({ beta: true, open: true });
  });

  it("warns once when no user is given", async () => {
    const logger = fakeLogger();
    const client = createClient({
      key: serverKey,
      fetch: vi.fn().mockResolvedValue(rulesResponse()),
      storage: memoryStorage(),
      logger,
    });
    await client.ready();
    expect(client.isEnabled("open")).toBe(true);
    client.isEnabled("open");
    expect(logger.warn).toHaveBeenCalledTimes(1);
  });

  it("revalidates with If-None-Match and keeps rules on 304", async () => {
    const fetchFunction = vi
      .fn()
      .mockResolvedValueOnce(rulesResponse())
      .mockResolvedValueOnce(jsonResponse(304));
    const client = createClient({ key: serverKey, fetch: fetchFunction, storage: memoryStorage() });
    await client.ready();
    await client.refresh();
    expect(fetchFunction.mock.calls[1]![1].headers["If-None-Match"]).toBe('"env-EnvPublicId01-v3"');
    expect(client.status).toBe("ready");
    expect(client.isEnabled("open", { key: "u" })).toBe(true);
  });

  it("keeps old rules and reports stale when a refresh fails", async () => {
    const fetchFunction = vi
      .fn()
      .mockResolvedValueOnce(rulesResponse())
      .mockResolvedValueOnce(jsonResponse(401));
    const client = createClient({
      key: serverKey,
      fetch: fetchFunction,
      storage: memoryStorage(),
      logger: fakeLogger(),
    });
    await client.ready();
    await client.refresh();
    expect(client.status).toBe("stale");
    expect(client.isEnabled("open", { key: "u" })).toBe(true);
  });

  it("does not store rules by default but does when storage is given", async () => {
    const fetchFunction = vi.fn().mockImplementation(async () => rulesResponse());
    await createClient({ key: serverKey, fetch: fetchFunction }).ready();

    const storage = memoryStorage();
    await createClient({ key: serverKey, fetch: fetchFunction, storage }).ready();
    expect(storage.getItem(storageKeys.rules("AbCdEfGhIjKl"))).toContain("beta");

    const offline = createClient({
      key: serverKey,
      fetch: vi.fn().mockResolvedValue(jsonResponse(401)),
      storage,
      logger: fakeLogger(),
    });
    await offline.ready();
    expect(offline.status).toBe("stale");
    expect(offline.isEnabled("open", { key: "u" })).toBe(true);
  });
});
