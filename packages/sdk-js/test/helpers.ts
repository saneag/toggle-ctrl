import { vi } from "vitest";

import type { Logger } from "../src/types.js";

export const clientKey = "tc_client_AbCdEfGhIjKl_" + "a".repeat(43);
export const serverKey = "tc_server_AbCdEfGhIjKl_" + "b".repeat(43);

export function jsonResponse(
  status: number,
  body: unknown = {},
  headers: Record<string, string> = {},
) {
  return new Response(status === 304 ? null : JSON.stringify(body), { status, headers });
}

export function flagsResponse(flags: Record<string, boolean>, environmentId = "EnvPublicId01") {
  return jsonResponse(200, {
    environment: { id: environmentId, name: "Production" },
    flags,
    evaluatedAt: "2026-12-07T19:00:00.000Z",
  });
}

export function fakeLogger() {
  return { warn: vi.fn<Logger["warn"]>(), error: vi.fn<Logger["error"]>() };
}

// Newer Node versions define their own localStorage getter, which hides the one from happy-dom.
export function installLocalStorage(): void {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
    clear: () => values.clear(),
  };
  Object.defineProperty(window, "localStorage", { value: storage, configurable: true });
}
