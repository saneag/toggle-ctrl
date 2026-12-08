import { targetingLimits } from "./limits.js";
import type {
  EvaluationAttributeValue,
  EvaluationUser,
  ParseResult,
  Targeting,
  TargetingCondition,
  TargetingOperator,
  TargetingOutcome,
  TargetingRule,
} from "./types.js";

const operators: TargetingOperator[] = [
  "equals",
  "notEquals",
  "in",
  "contains",
  "startsWith",
  "endsWith",
];

class ValidationFailure extends Error {}

function fail(message: string): never {
  throw new ValidationFailure(message);
}

function toResult<T>(read: () => T): ParseResult<T> {
  try {
    return { ok: true, value: read() };
  } catch (error) {
    if (error instanceof ValidationFailure) return { ok: false, message: error.message };
    throw error;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim() || value.length > targetingLimits.textLength) {
    fail(`${label} must be 1 to ${targetingLimits.textLength} characters`);
  }
  return value.trim();
}

function readTextList(value: unknown, label: string, max: number): string[] {
  if (!Array.isArray(value) || value.length > max)
    fail(`${label} must be a list of at most ${max}`);
  return [...new Set(value.map((item) => readText(item, label)))];
}

function readPercentage(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100) {
    fail(`${label} must be a number from 0 to 100`);
  }
  return Math.round(value * 100) / 100;
}

function readCondition(value: unknown): TargetingCondition {
  if (!isRecord(value)) fail("Each condition must be an object");
  const operator = value.operator;
  if (typeof operator !== "string" || !operators.includes(operator as TargetingOperator)) {
    fail(`Condition operator must be one of: ${operators.join(", ")}`);
  }
  const values = readTextList(value.values, "Condition values", targetingLimits.valuesPerCondition);
  if (!values.length) fail("A condition needs at least one value");
  return {
    attribute: readText(value.attribute, "Condition attribute"),
    operator: operator as TargetingOperator,
    values,
  };
}

function readOutcome(value: unknown): TargetingOutcome {
  if (!isRecord(value)) fail("Each rule needs an outcome");
  if (value.type === "on" || value.type === "off") return { type: value.type };
  if (value.type === "rollout") {
    return { type: "rollout", percentage: readPercentage(value.percentage, "Rollout percentage") };
  }
  return fail("Rule outcome must be on, off, or rollout");
}

function readRule(value: unknown): TargetingRule {
  if (!isRecord(value)) fail("Each rule must be an object");
  const conditions = value.conditions;
  if (
    !Array.isArray(conditions) ||
    !conditions.length ||
    conditions.length > targetingLimits.conditionsPerRule
  ) {
    fail(`Each rule needs 1 to ${targetingLimits.conditionsPerRule} conditions`);
  }
  return { conditions: conditions.map(readCondition), outcome: readOutcome(value.outcome) };
}

function readTargeting(value: unknown): Targeting | null {
  if (value === null) return null;
  if (!isRecord(value)) return fail("Targeting must be an object or null");
  const rules = value.rules ?? [];
  if (!Array.isArray(rules) || rules.length > targetingLimits.rules) {
    fail(`Targeting allows at most ${targetingLimits.rules} rules`);
  }
  const allowKeys = readTextList(value.allowKeys ?? [], "Allow list", targetingLimits.keys);
  const denyKeys = readTextList(value.denyKeys ?? [], "Deny list", targetingLimits.keys);
  if (allowKeys.length + denyKeys.length > targetingLimits.keys) {
    fail(`Allow and deny lists allow ${targetingLimits.keys} keys in total`);
  }
  return {
    allowKeys,
    denyKeys,
    rules: rules.map(readRule),
    defaultRollout: readPercentage(value.defaultRollout ?? 100, "Default rollout"),
  };
}

function readEvaluationUser(value: unknown): EvaluationUser {
  if (!isRecord(value)) return fail("A user with a key is required");
  const key = readText(value.key, "User key");
  const rawAttributes = value.attributes ?? {};
  if (!isRecord(rawAttributes) || Object.keys(rawAttributes).length > targetingLimits.attributes) {
    fail(`Attributes must be an object with at most ${targetingLimits.attributes} entries`);
  }
  const attributes: Record<string, EvaluationAttributeValue> = {};
  for (const [name, attribute] of Object.entries(rawAttributes)) {
    if (
      name.length > targetingLimits.textLength ||
      !["string", "number", "boolean"].includes(typeof attribute) ||
      String(attribute).length > targetingLimits.textLength
    ) {
      fail(`Attribute "${name.slice(0, 40)}" must be a short string, number, or boolean`);
    }
    attributes[name] = attribute as EvaluationAttributeValue;
  }
  return { key, attributes };
}

export function parseTargeting(input: unknown): ParseResult<Targeting | null> {
  return toResult(() => readTargeting(input));
}

export function parseEvaluationUser(input: unknown): ParseResult<EvaluationUser> {
  return toResult(() => readEvaluationUser(input));
}
