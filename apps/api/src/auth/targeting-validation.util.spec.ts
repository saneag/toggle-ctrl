import { BadRequestException } from "@nestjs/common";

import {
  type EvaluationResult,
  type EvaluationUser,
  type ToggleRules,
  evaluateToggle,
} from "@toggle-ctrl/evaluator";

import golden from "../../../../packages/evaluator/test/golden.json" with { type: "json" };
import { readEvaluationUser, readTargeting } from "./targeting-validation.util.js";

describe("targeting validation wrapper", () => {
  it("returns normalized values and maps failures to BadRequestException", () => {
    expect(readTargeting(null)).toBeNull();
    expect(readEvaluationUser({ key: "u" })).toEqual({ key: "u", attributes: {} });
    expect(() => readTargeting({ defaultRollout: 101 })).toThrow(BadRequestException);
    expect(() => readEvaluationUser({ key: "" })).toThrow(BadRequestException);
  });
});

describe("shared golden evaluations", () => {
  it("evaluates to the same results as the evaluator package", () => {
    const cases = golden.evaluations as unknown as {
      toggle: ToggleRules;
      user: EvaluationUser;
      expected: EvaluationResult;
    }[];
    for (const { toggle, user, expected } of cases) {
      expect(evaluateToggle(toggle, user)).toEqual(expected);
    }
  });
});
