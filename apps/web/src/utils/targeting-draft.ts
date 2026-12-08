import type {
  ConditionDraft,
  RuleDraft,
  Targeting,
  TargetingDraft,
  TargetingRule,
} from "../types.js";

let draftId = 0;
const nextId = () => `draft-${++draftId}`;

export function newConditionDraft(): ConditionDraft {
  return { id: nextId(), attribute: "", operator: "equals", values: "" };
}

export function newRuleDraft(): RuleDraft {
  return { id: nextId(), conditions: [newConditionDraft()], outcomeType: "on", percentage: "50" };
}

export function draftFromTargeting(targeting: Targeting | null): TargetingDraft {
  if (!targeting) return { allowKeys: "", denyKeys: "", defaultRollout: "100", rules: [] };
  return {
    allowKeys: targeting.allowKeys.join("\n"),
    denyKeys: targeting.denyKeys.join("\n"),
    defaultRollout: String(targeting.defaultRollout),
    rules: targeting.rules.map((rule) => ({
      id: nextId(),
      outcomeType: rule.outcome.type,
      percentage: rule.outcome.type === "rollout" ? String(rule.outcome.percentage) : "50",
      conditions: rule.conditions.map((condition) => ({
        id: nextId(),
        attribute: condition.attribute,
        operator: condition.operator,
        values: condition.values.join(", "),
      })),
    })),
  };
}

function splitList(value: string, separator: RegExp): string[] {
  return [
    ...new Set(
      value
        .split(separator)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

export function parsePercentage(value: string): number | null {
  const percentage = Number(value);
  return value.trim() !== "" && Number.isFinite(percentage) && percentage >= 0 && percentage <= 100
    ? percentage
    : null;
}

export function targetingFromDraft(draft: TargetingDraft): Targeting {
  const defaultRollout = parsePercentage(draft.defaultRollout);
  if (defaultRollout === null) throw new Error("Default rollout must be from 0 to 100.");
  const rules: TargetingRule[] = draft.rules.map((rule, index) => {
    const label = `Rule ${index + 1}`;
    const conditions = rule.conditions.map((condition) => {
      const values = splitList(condition.values, /,/);
      if (!condition.attribute.trim() || !values.length) {
        throw new Error(`${label} needs an attribute and at least one value in every condition.`);
      }
      return { attribute: condition.attribute.trim(), operator: condition.operator, values };
    });
    if (!conditions.length) throw new Error(`${label} needs at least one condition.`);
    if (rule.outcomeType !== "rollout") return { conditions, outcome: { type: rule.outcomeType } };
    const percentage = parsePercentage(rule.percentage);
    if (percentage === null) throw new Error(`${label} rollout must be from 0 to 100.`);
    return { conditions, outcome: { type: "rollout", percentage } };
  });
  return {
    allowKeys: splitList(draft.allowKeys, /[\n,]/),
    denyKeys: splitList(draft.denyKeys, /[\n,]/),
    rules,
    defaultRollout,
  };
}

export function parseAttributes(text: string): Record<string, string | number | boolean> {
  const attributes: Record<string, string | number | boolean> = {};
  for (const line of text.split("\n")) {
    const separator = line.indexOf("=");
    if (separator < 1) continue;
    const name = line.slice(0, separator).trim();
    const raw = line.slice(separator + 1).trim();
    if (!name) continue;
    attributes[name] = raw === "true" ? true : raw === "false" ? false : raw;
  }
  return attributes;
}

export function describeReason(result: {
  value: boolean;
  reason: { kind: string; ruleIndex?: number; bucket?: number };
}): string {
  const { reason } = result;
  switch (reason.kind) {
    case "DISABLED":
      return "The toggle is switched off, so it is off for everyone.";
    case "DENY_LIST":
      return "This user is on the deny list.";
    case "ALLOW_LIST":
      return "This user is on the allow list.";
    case "RULE_MATCH":
      return `Matched rule ${(reason.ruleIndex ?? 0) + 1}${
        reason.bucket === undefined ? "" : ` (rollout bucket ${(reason.bucket / 100).toFixed(2)}%)`
      }.`;
    default:
      return reason.bucket === undefined
        ? "No targeting, so the toggle is on for everyone."
        : `No rule matched; default rollout (bucket ${(reason.bucket / 100).toFixed(2)}%).`;
  }
}
