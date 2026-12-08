import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { requestJson, retryDelayMs } from "../src/http.js";

function reply(status: number, body: unknown = {}, headers: Record<string, string> = {}) {
  return new Response(status === 304 ? null : JSON.stringify(body), { status, headers });
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("requestJson", () => {
  it("returns the body and etag on success", async () => {
    const fetchFunction = vi.fn().mockResolvedValue(reply(200, { ok: true }, { ETag: '"v1"' }));
    const result = await requestJson(fetchFunction, "https://x/y", {}, 1000);
    expect(result).toEqual({ status: 200, body: { ok: true }, etag: '"v1"' });
  });

  it("returns 304 without a body", async () => {
    const fetchFunction = vi.fn().mockResolvedValue(reply(304));
    expect((await requestJson(fetchFunction, "u", {}, 1000)).status).toBe(304);
  });

  it("does not retry 4xx", async () => {
    const fetchFunction = vi.fn().mockResolvedValue(reply(401));
    const result = await requestJson(fetchFunction, "u", {}, 1000);
    expect(result.status).toBe(401);
    expect(fetchFunction).toHaveBeenCalledTimes(1);
  });

  it("retries once after a network error", async () => {
    const fetchFunction = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(reply(200));
    const pending = requestJson(fetchFunction, "u", {}, 1000);
    await vi.advanceTimersByTimeAsync(retryDelayMs);
    expect((await pending).status).toBe(200);
    expect(fetchFunction).toHaveBeenCalledTimes(2);
  });

  it("retries once after 5xx and returns the final 5xx", async () => {
    const fetchFunction = vi.fn().mockResolvedValue(reply(503));
    const pending = requestJson(fetchFunction, "u", {}, 1000);
    await vi.advanceTimersByTimeAsync(retryDelayMs);
    expect((await pending).status).toBe(503);
    expect(fetchFunction).toHaveBeenCalledTimes(2);
  });

  it("aborts a request that takes longer than the timeout", async () => {
    const fetchFunction = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );
    const pending = requestJson(fetchFunction, "u", {}, 100).catch((error: Error) => error.message);
    await vi.advanceTimersByTimeAsync(100 + retryDelayMs + 100);
    expect(await pending).toBe("aborted");
    expect(fetchFunction).toHaveBeenCalledTimes(2);
  });
});
