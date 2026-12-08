import { describe, expect, it } from "vitest";

import { rolloutBucket } from "../src/bucket.js";
import { evaluateToggle } from "../src/evaluate.js";
import { murmurhash3_32 } from "../src/murmurhash3.js";
import type { EvaluationResult, EvaluationUser, ToggleRules } from "../src/types.js";
import { toUtf8Bytes } from "../src/utf8.js";
import golden from "./golden.json";

type Golden = {
  hashes: { input: string; seed: number; hash: number }[];
  buckets: { toggleId: string; userKey: string; bucket: number }[];
  evaluations: { toggle: ToggleRules; user: EvaluationUser; expected: EvaluationResult }[];
};
const cases = golden as Golden;

describe("golden vectors", () => {
  it("has at least 200 cases", () => {
    expect(
      cases.hashes.length + cases.buckets.length + cases.evaluations.length,
    ).toBeGreaterThanOrEqual(200);
  });

  it("hashes match", () => {
    for (const { input, seed, hash } of cases.hashes) {
      expect(murmurhash3_32(toUtf8Bytes(input), seed), JSON.stringify(input)).toBe(hash);
    }
  });

  it("buckets match", () => {
    for (const { toggleId, userKey, bucket } of cases.buckets) {
      expect(rolloutBucket(toggleId, userKey)).toBe(bucket);
    }
  });

  it("evaluations match", () => {
    for (const { toggle, user, expected } of cases.evaluations) {
      expect(evaluateToggle(toggle, user)).toEqual(expected);
    }
  });
});
