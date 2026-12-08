import { createHash } from "node:crypto";

import type {
  EvaluationResult,
  EvaluationUser,
  Targeting,
  TargetingCondition,
} from "./types/targeting.types.js";

const bucketCount = 10_000;

export function rolloutBucket(toggleId: string, userKey: string): number {
  const digest = createHash("sha256").update(`${toggleId}:${userKey}`).digest();
  return digest.readUInt32BE(0) % bucketCount;
}

function isInRollout(bucket: number, percentage: number): boolean {
  return bucket < Math.round(percentage * (bucketCount / 100));
}

function matchesCondition(condition: TargetingCondition, user: EvaluationUser): boolean {
  const raw = user.attributes[condition.attribute];
  if (raw === undefined) return false;
  const actual = String(raw);
  const { values } = condition;
  switch (condition.operator) {
    case "equals":
    case "in":
      return values.includes(actual);
    case "notEquals":
      return !values.includes(actual);
    case "contains":
      return values.some((value) => actual.includes(value));
    case "startsWith":
      return values.some((value) => actual.startsWith(value));
    case "endsWith":
      return values.some((value) => actual.endsWith(value));
  }
}

export function evaluateToggle(
  toggle: { id: string; enabled: boolean; targeting: Targeting | null },
  user: EvaluationUser,
): EvaluationResult {
  if (!toggle.enabled) return { value: false, reason: { kind: "DISABLED" } };
  const targeting = toggle.targeting;
  if (!targeting) return { value: true, reason: { kind: "ROLLOUT" } };

  if (targeting.denyKeys.includes(user.key)) {
    return { value: false, reason: { kind: "DENY_LIST" } };
  }
  if (targeting.allowKeys.includes(user.key)) {
    return { value: true, reason: { kind: "ALLOW_LIST" } };
  }

  const bucket = rolloutBucket(toggle.id, user.key);
  for (const [ruleIndex, rule] of targeting.rules.entries()) {
    if (!rule.conditions.every((condition) => matchesCondition(condition, user))) continue;
    const { outcome } = rule;
    const value =
      outcome.type === "on" ||
      (outcome.type === "rollout" && isInRollout(bucket, outcome.percentage));
    return { value, reason: { kind: "RULE_MATCH", ruleIndex, bucket } };
  }

  return {
    value: isInRollout(bucket, targeting.defaultRollout),
    reason: { kind: "ROLLOUT", bucket },
  };
}
