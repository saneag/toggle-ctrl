export type TargetingOperator =
  "equals" | "notEquals" | "in" | "contains" | "startsWith" | "endsWith";

export type TargetingOutcomeType = "on" | "off" | "rollout";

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

export type ConditionDraft = {
  id: string;
  attribute: string;
  operator: TargetingOperator;
  values: string;
};

export type RuleDraft = {
  id: string;
  conditions: ConditionDraft[];
  outcomeType: TargetingOutcomeType;
  percentage: string;
};

export type TargetingDraft = {
  allowKeys: string;
  denyKeys: string;
  defaultRollout: string;
  rules: RuleDraft[];
};

export type EvaluationReason = {
  kind: "DISABLED" | "DENY_LIST" | "ALLOW_LIST" | "RULE_MATCH" | "ROLLOUT";
  ruleIndex?: number;
  bucket?: number;
};

export type EvaluationResult = { value: boolean; reason: EvaluationReason };

export type EvaluationRequest = {
  user: { key: string; attributes: Record<string, string | number | boolean> };
  targeting: Targeting;
  environmentId: string;
};
