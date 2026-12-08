import { describe, expect, it } from "vitest";

import { rolloutBucket } from "../src/bucket.js";
import { evaluateToggle } from "../src/evaluate.js";
import type { Targeting } from "../src/types.js";

const base: Targeting = { allowKeys: [], denyKeys: [], rules: [], defaultRollout: 100 };
const toggle = (targeting: Targeting | null, enabled = true) => ({
  id: "toggle-1",
  enabled,
  targeting,
});
const user = (key: string, attributes = {}) => ({ key, attributes });

describe("evaluateToggle", () => {
  it("is on for everyone without targeting and off when the master switch is off", () => {
    expect(evaluateToggle(toggle(null), user("a")).value).toBe(true);
    expect(evaluateToggle(toggle(null, false), user("a"))).toEqual({
      value: false,
      reason: { kind: "DISABLED" },
    });
  });

  it("applies deny before allow, and both before rules", () => {
    const targeting: Targeting = {
      ...base,
      allowKeys: ["a", "b"],
      denyKeys: ["a"],
      rules: [
        {
          conditions: [{ attribute: "plan", operator: "equals", values: ["x"] }],
          outcome: { type: "off" },
        },
      ],
    };
    expect(evaluateToggle(toggle(targeting), user("a")).reason.kind).toBe("DENY_LIST");
    expect(evaluateToggle(toggle(targeting), user("b", { plan: "x" }))).toMatchObject({
      value: true,
      reason: { kind: "ALLOW_LIST" },
    });
  });

  it("uses the first matching rule and requires every condition to match", () => {
    const targeting: Targeting = {
      ...base,
      defaultRollout: 0,
      rules: [
        {
          conditions: [
            { attribute: "country", operator: "in", values: ["US", "CA"] },
            { attribute: "email", operator: "endsWith", values: ["@acme.com"] },
          ],
          outcome: { type: "on" },
        },
        {
          conditions: [{ attribute: "country", operator: "equals", values: ["US"] }],
          outcome: { type: "off" },
        },
      ],
    };
    const both = evaluateToggle(
      toggle(targeting),
      user("u", { country: "US", email: "a@acme.com" }),
    );
    expect(both).toMatchObject({ value: true, reason: { kind: "RULE_MATCH", ruleIndex: 0 } });
    const second = evaluateToggle(
      toggle(targeting),
      user("u", { country: "US", email: "a@b.com" }),
    );
    expect(second).toMatchObject({ value: false, reason: { kind: "RULE_MATCH", ruleIndex: 1 } });
    expect(evaluateToggle(toggle(targeting), user("u")).reason.kind).toBe("ROLLOUT");
  });

  it("never matches a condition on a missing attribute", () => {
    const targeting: Targeting = {
      ...base,
      defaultRollout: 0,
      rules: [
        {
          conditions: [{ attribute: "plan", operator: "notEquals", values: ["free"] }],
          outcome: { type: "on" },
        },
      ],
    };
    expect(evaluateToggle(toggle(targeting), user("u")).value).toBe(false);
    expect(evaluateToggle(toggle(targeting), user("u", { plan: "pro" })).value).toBe(true);
  });
});

describe("percentage rollouts", () => {
  it("assigns a stable bucket per flag and user", () => {
    expect(rolloutBucket("t", "u")).toBe(rolloutBucket("t", "u"));
    expect(rolloutBucket("t", "u")).not.toBe(rolloutBucket("other", "u"));
  });

  it("is monotonic: raising the percentage only adds users", () => {
    const users = Array.from({ length: 500 }, (_, index) => `user-${index}`);
    const on = (percentage: number) =>
      new Set(
        users.filter(
          (key) => evaluateToggle(toggle({ ...base, defaultRollout: percentage }), user(key)).value,
        ),
      );
    const small = on(20);
    const large = on(60);
    expect([...small].every((key) => large.has(key))).toBe(true);
    expect(on(0).size).toBe(0);
    expect(on(100).size).toBe(users.length);
    expect(Math.abs(small.size - 100)).toBeLessThan(40);
  });

  it("rolls out to 29-31% of 100,000 keys at 30%", () => {
    let seed = 12345;
    const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0);
    let on = 0;
    for (let i = 0; i < 100_000; i++) {
      const key = `${next().toString(36)}-${i}`;
      if (evaluateToggle(toggle({ ...base, defaultRollout: 30 }), user(key)).value) on++;
    }
    expect(on).toBeGreaterThan(29_000);
    expect(on).toBeLessThan(31_000);
  });

  it("converts numbers and booleans to strings when matching", () => {
    const targeting: Targeting = {
      ...base,
      defaultRollout: 0,
      rules: [
        {
          conditions: [{ attribute: "age", operator: "equals", values: ["42"] }],
          outcome: { type: "on" },
        },
      ],
    };
    expect(evaluateToggle(toggle(targeting), user("u", { age: 42 })).value).toBe(true);
  });
});
