import { evaluateToggle } from "@toggle-ctrl/evaluator";
import type { EvaluationResult, EvaluationUser, ToggleRules } from "@toggle-ctrl/evaluator";
import { describe, expect, it, vi } from "vitest";

import golden from "../../evaluator/test/golden.json";
import { createClient } from "../src/client.js";
import { memoryStorage } from "../src/storage.js";
import { jsonResponse, serverKey } from "./helpers.js";

type Case = { toggle: ToggleRules; user: EvaluationUser; expected: EvaluationResult };
const evaluations = (golden as { evaluations: Case[] }).evaluations;

describe("server mode against the evaluator golden file", () => {
  it("matches every golden evaluation", async () => {
    for (const { toggle, user, expected } of evaluations) {
      const rules = [{ ...toggle, name: "flag" }];
      const client = createClient({
        key: serverKey,
        fetch: vi
          .fn()
          .mockResolvedValue(
            jsonResponse(200, { environment: { id: "E", name: "E" }, version: 1, toggles: rules }),
          ),
        storage: memoryStorage(),
      });
      await client.ready();
      expect(client.isEnabled("flag", user)).toBe(expected.value);
      expect(evaluateToggle(toggle, user)).toEqual(expected);
      client.destroy();
    }
  });
});
