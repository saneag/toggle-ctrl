import { useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type {
  ConditionDraft,
  Environment,
  FeatureToggle,
  RuleDraft,
  Targeting,
  TargetingDraft,
  TargetingOutcomeType,
} from "../types.js";
import {
  evaluateFeatureToggleDraft,
  updateFeatureToggleEnvironment,
} from "../utils/feature-toggles.js";
import {
  draftFromTargeting,
  newConditionDraft,
  newRuleDraft,
  parseAttributes,
  targetingFromDraft,
} from "../utils/targeting-draft.js";

function isEveryone(targeting: Targeting): boolean {
  return (
    !targeting.allowKeys.length &&
    !targeting.denyKeys.length &&
    !targeting.rules.length &&
    targeting.defaultRollout === 100
  );
}

export function useTargetingEditor(
  organizationId: string,
  toggle: FeatureToggle,
  environment: Environment,
  onSaved: () => void,
) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<TargetingDraft>(() => draftFromTargeting(toggle.targeting));
  const [formError, setFormError] = useState("");
  const [testKey, setTestKey] = useState("");
  const [testAttributes, setTestAttributes] = useState("");

  const saveMutation = useMutation({
    mutationFn: (targeting: Targeting | null) =>
      updateFeatureToggleEnvironment(organizationId, toggle.id, environment.id, { targeting }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["feature-toggles", organizationId] }),
        queryClient.invalidateQueries({
          queryKey: ["feature-toggle-history", organizationId, toggle.id],
        }),
      ]);
      toast.success("Targeting saved.");
      onSaved();
    },
    onError: (error) => setFormError(error.message),
  });
  const testMutation = useMutation({
    mutationFn: (targeting: Targeting) =>
      evaluateFeatureToggleDraft(organizationId, toggle.id, {
        user: { key: testKey.trim(), attributes: parseAttributes(testAttributes) },
        targeting,
        environmentId: environment.id,
      }),
  });

  function updateRule(ruleId: string, patch: (rule: RuleDraft) => RuleDraft) {
    setDraft((current) => ({
      ...current,
      rules: current.rules.map((rule) => (rule.id === ruleId ? patch(rule) : rule)),
    }));
  }

  function readDraft(): Targeting | null {
    try {
      setFormError("");
      return targetingFromDraft(draft);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Check the targeting fields.");
      return null;
    }
  }

  return {
    draft,
    setDraft,
    formError,
    testKey,
    setTestKey,
    testAttributes,
    setTestAttributes,
    isSaving: saveMutation.isPending,
    isTesting: testMutation.isPending,
    testResult: testMutation.data,
    testError: testMutation.error?.message ?? "",
    addRule: () =>
      setDraft((current) => ({ ...current, rules: [...current.rules, newRuleDraft()] })),
    removeRule: (ruleId: string) =>
      setDraft((current) => ({
        ...current,
        rules: current.rules.filter((rule) => rule.id !== ruleId),
      })),
    moveRule: (ruleId: string, direction: -1 | 1) =>
      setDraft((current) => {
        const index = current.rules.findIndex((rule) => rule.id === ruleId);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= current.rules.length) return current;
        const rules = [...current.rules];
        [rules[index], rules[target]] = [rules[target]!, rules[index]!];
        return { ...current, rules };
      }),
    setOutcome: (ruleId: string, outcomeType: TargetingOutcomeType) =>
      updateRule(ruleId, (rule) => ({ ...rule, outcomeType })),
    setPercentage: (ruleId: string, percentage: string) =>
      updateRule(ruleId, (rule) => ({ ...rule, percentage })),
    changeCondition: (ruleId: string, conditionId: string, patch: Partial<ConditionDraft>) =>
      updateRule(ruleId, (rule) => ({
        ...rule,
        conditions: rule.conditions.map((condition) =>
          condition.id === conditionId ? { ...condition, ...patch } : condition,
        ),
      })),
    addCondition: (ruleId: string) =>
      updateRule(ruleId, (rule) => ({
        ...rule,
        conditions: [...rule.conditions, newConditionDraft()],
      })),
    removeCondition: (ruleId: string, conditionId: string) =>
      updateRule(ruleId, (rule) => ({
        ...rule,
        conditions: rule.conditions.filter((condition) => condition.id !== conditionId),
      })),
    reset: () => {
      setFormError("");
      setDraft(draftFromTargeting(null));
    },
    save: () => {
      const targeting = readDraft();
      if (targeting) saveMutation.mutate(isEveryone(targeting) ? null : targeting);
    },
    test: () => {
      const targeting = readDraft();
      if (!targeting) return;
      if (!testKey.trim()) {
        setFormError("Enter a user key to test.");
        return;
      }
      testMutation.mutate(targeting);
    },
  };
}
