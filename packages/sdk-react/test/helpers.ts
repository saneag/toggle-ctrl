import { createClient } from "@toggle-ctrl/js";
import type { FlagMap } from "@toggle-ctrl/js";

const clientKey = "tc_client_AbCdEfGhIjKl_" + "a".repeat(43);

export function flagsResponse(flags: FlagMap) {
  const body = {
    environment: { id: "EnvPublicId01", name: "Production" },
    flags,
    evaluatedAt: "2026-12-07T19:00:00.000Z",
  };
  return new Response(JSON.stringify(body), { status: 200 });
}

export function createTestClient(fetchFunction: () => Promise<Response>) {
  return createClient({
    key: clientKey,
    user: { key: "user-1" },
    defaults: { a: false, b: false },
    fetch: fetchFunction,
    storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
  });
}
