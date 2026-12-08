import { describe, expect, it } from "vitest";

import evaluatorGolden from "../../../../../packages/evaluator/test/golden.json";
import publicGolden from "../../../public/docs/golden.json";

describe("published golden.json", () => {
  it("matches the evaluator test vectors", () => {
    expect(publicGolden).toEqual(evaluatorGolden);
  });
});
