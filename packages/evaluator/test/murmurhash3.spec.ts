import { describe, expect, it } from "vitest";

import { murmurhash3_32 } from "../src/murmurhash3.js";
import { toUtf8Bytes } from "../src/utf8.js";

const hash = (text: string, seed = 0) => murmurhash3_32(toUtf8Bytes(text), seed);

describe("murmurhash3_32", () => {
  it.each([
    ["", 0, 0x00000000],
    ["", 1, 0x514e28b7],
    ["", 0xffffffff, 0x81f16f39],
    ["test", 0, 0xba6bd213],
    ["Hello, world!", 0, 0xc0363e43],
    ["The quick brown fox jumps over the lazy dog", 0, 0x2e4ff723],
    ["aaaa", 0x9747b28c, 0x5a97808a],
    ["aaa", 0x9747b28c, 0x283e0130],
    ["aa", 0x9747b28c, 0x5d211726],
    ["a", 0x9747b28c, 0x7fa09ea6],
  ])("matches the reference vector for %j (seed %i)", (text, seed, expected) => {
    expect(hash(text, seed)).toBe(expected);
  });
});

describe("toUtf8Bytes", () => {
  it("matches TextEncoder for ASCII, two, three, and four byte characters and lone surrogates", () => {
    const samples = ["abc", "ü", "€", "😀 ok", "日本語", "\ud800", "a\udc00b"];
    for (const sample of samples) {
      expect(Array.from(toUtf8Bytes(sample))).toEqual(Array.from(new TextEncoder().encode(sample)));
    }
  });
});
