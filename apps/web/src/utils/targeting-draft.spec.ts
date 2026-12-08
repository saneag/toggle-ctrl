import { describe, expect, it } from "vitest";

import { draftFromTargeting, parseAttributes, targetingFromDraft } from "./targeting-draft.js";

describe("targeting draft conversion", () => {
  it("round-trips targeting through the editable draft", () => {
    const targeting = {
      allowKeys: ["a", "b"],
      denyKeys: ["c"],
      defaultRollout: 25,
      rules: [
        {
          conditions: [{ attribute: "country", operator: "in" as const, values: ["US", "CA"] }],
          outcome: { type: "rollout" as const, percentage: 40 },
        },
      ],
    };
    expect(targetingFromDraft(draftFromTargeting(targeting))).toEqual(targeting);
  });

  it("treats no targeting as an empty draft that means everyone", () => {
    expect(targetingFromDraft(draftFromTargeting(null))).toEqual({
      allowKeys: [],
      denyKeys: [],
      rules: [],
      defaultRollout: 100,
    });
  });

  it("explains invalid drafts", () => {
    const draft = draftFromTargeting(null);
    expect(() => targetingFromDraft({ ...draft, defaultRollout: "150" })).toThrow(/0 to 100/);
    const withRule = draftFromTargeting({
      allowKeys: [],
      denyKeys: [],
      defaultRollout: 100,
      rules: [
        {
          conditions: [{ attribute: "", operator: "equals", values: ["x"] }],
          outcome: { type: "on" },
        },
      ],
    });
    expect(() => targetingFromDraft(withRule)).toThrow(/Rule 1 needs an attribute/);
  });

  it("parses test attributes from key=value lines", () => {
    expect(parseAttributes("country=US\nbeta=true\n\nbad line\nage=30")).toEqual({
      country: "US",
      beta: true,
      age: "30",
    });
  });
});
