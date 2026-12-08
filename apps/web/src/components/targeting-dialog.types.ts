import type {
  ConditionDraft,
  Environment,
  EvaluationResult,
  FeatureToggle,
  RuleDraft,
  TargetingOutcomeType,
} from "../types.js";

export type TargetingDialogProps = {
  organizationId: string;
  toggle: FeatureToggle | null;
  environment: Environment | null;
  onClose: () => void;
};

export type TargetingRuleEditorProps = {
  rule: RuleDraft;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  onOutcomeChange: (outcomeType: TargetingOutcomeType) => void;
  onPercentageChange: (percentage: string) => void;
  onConditionChange: (conditionId: string, patch: Partial<ConditionDraft>) => void;
  onAddCondition: () => void;
  onRemoveCondition: (conditionId: string) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
};

export type TargetingTestPanelProps = {
  userKey: string;
  onUserKeyChange: (key: string) => void;
  attributes: string;
  onAttributesChange: (attributes: string) => void;
  isPending: boolean;
  result: EvaluationResult | undefined;
  errorMessage: string;
  onTest: () => void;
};

export type TargetingEditorProps = {
  organizationId: string;
  toggle: FeatureToggle;
  environment: Environment;
  onClose: () => void;
};
