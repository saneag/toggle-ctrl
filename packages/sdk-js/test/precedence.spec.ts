import { describe, expect, it } from "vitest";

import { resolveFlag } from "../src/precedence.js";

describe("resolveFlag", () => {
  it("prefers override, then server, then cache, then default, then false", () => {
    expect(resolveFlag({ override: false, server: true, cache: true, fallback: true })).toEqual({
      value: false,
      source: "override",
    });
    expect(resolveFlag({ server: false, cache: true, fallback: true })).toEqual({
      value: false,
      source: "server",
    });
    expect(resolveFlag({ cache: false, fallback: true })).toEqual({
      value: false,
      source: "cache",
    });
    expect(resolveFlag({ fallback: true })).toEqual({ value: true, source: "default" });
    expect(resolveFlag({})).toEqual({ value: false, source: "missing" });
  });

  it("covers every combination of present and absent inputs", () => {
    const layers = ["override", "server", "cache", "fallback"] as const;
    const sources = ["override", "server", "cache", "default"] as const;
    for (let mask = 0; mask < 16; mask++) {
      const input: Record<string, boolean> = {};
      layers.forEach((layer, index) => {
        if (mask & (1 << index)) input[layer] = index % 2 === 0;
      });
      const firstPresent = layers.findIndex((layer) => layer in input);
      const result = resolveFlag(input);
      expect(result.source).toBe(firstPresent === -1 ? "missing" : sources[firstPresent]);
      expect(result.value).toBe(firstPresent === -1 ? false : firstPresent % 2 === 0);
    }
  });
});
