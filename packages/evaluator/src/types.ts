export type TargetingOperator =
  "equals" | "notEquals" | "in" | "contains" | "startsWith" | "endsWith";

export type TargetingCondition = {
  attribute: string;
  operator: TargetingOperator;
  values: string[];
};

export type TargetingOutcome =
  { type: "on" } | { type: "off" } | { type: "rollout"; percentage: number };

export type TargetingRule = {
  conditions: TargetingCondition[];
  outcome: TargetingOutcome;
};

export type Targeting = {
  allowKeys: string[];
  denyKeys: string[];
  rules: TargetingRule[];
  defaultRollout: number;
};

export type EvaluationAttributeValue = string | number | boolean;

export type EvaluationUser = {
  key: string;
  attributes: Record<string, EvaluationAttributeValue>;
};

export type EvaluationReasonKind =
  "DISABLED" | "DENY_LIST" | "ALLOW_LIST" | "RULE_MATCH" | "ROLLOUT";

export type EvaluationReason = {
  kind: EvaluationReasonKind;
  ruleIndex?: number;
  bucket?: number;
};

export type EvaluationResult = {
  value: boolean;
  reason: EvaluationReason;
};

export type ToggleRules = {
  id: string;
  enabled: boolean;
  targeting: Targeting | null;
};

export type ParseResult<T> = { ok: true; value: T } | { ok: false; message: string };
