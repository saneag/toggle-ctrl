import { describe, expect, it } from "vitest";

import { parseEvaluationUser, parseTargeting } from "../src/validate.js";

const base = { allowKeys: [], denyKeys: [], rules: [], defaultRollout: 100 };
const invalid = (input: unknown) => expect(parseTargeting(input)).toMatchObject({ ok: false });

describe("parseTargeting", () => {
  it("normalizes valid input and allows null", () => {
    expect(parseTargeting(null)).toEqual({ ok: true, value: null });
    expect(parseTargeting({ allowKeys: [" a ", "a"] })).toEqual({
      ok: true,
      value: { ...base, allowKeys: ["a"] },
    });
    expect(parseTargeting({ defaultRollout: 12.345 })).toMatchObject({
      value: { defaultRollout: 12.35 },
    });
  });

  it("returns a message instead of throwing for invalid shapes", () => {
    invalid({ defaultRollout: 101 });
    invalid({ rules: [{ conditions: [], outcome: { type: "on" } }] });
    invalid({
      rules: [
        {
          conditions: [{ attribute: "a", operator: "regex", values: ["x"] }],
          outcome: { type: "on" },
        },
      ],
    });
    invalid({ rules: Array.from({ length: 21 }, () => ({})) });
    invalid("nope");
    expect(parseTargeting({ defaultRollout: -1 })).toEqual({
      ok: false,
      message: "Default rollout must be a number from 0 to 100",
    });
  });
});

describe("parseEvaluationUser", () => {
  it("accepts a user and rejects empty or long keys and bad attributes", () => {
    expect(parseEvaluationUser({ key: "u", attributes: { n: 1 } })).toEqual({
      ok: true,
      value: { key: "u", attributes: { n: 1 } },
    });
    expect(parseEvaluationUser({ key: "u" })).toMatchObject({ value: { attributes: {} } });
    expect(parseEvaluationUser({ key: "" })).toMatchObject({ ok: false });
    expect(parseEvaluationUser({ key: "k".repeat(257) })).toMatchObject({ ok: false });
    expect(parseEvaluationUser({ key: "u", attributes: { a: {} } })).toMatchObject({ ok: false });
    expect(parseEvaluationUser(undefined)).toMatchObject({ ok: false });
  });
});
