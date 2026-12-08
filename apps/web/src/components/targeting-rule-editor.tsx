import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";

import type { TargetingOperator, TargetingOutcomeType } from "../types.js";
import type { TargetingRuleEditorProps } from "./targeting-dialog.types.js";
import { Button } from "./ui/button.js";
import { Input } from "./ui/input.js";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select.js";

const operatorLabels: Record<TargetingOperator, string> = {
  equals: "is",
  notEquals: "is not",
  in: "is one of",
  contains: "contains",
  startsWith: "starts with",
  endsWith: "ends with",
};

const outcomeLabels: Record<TargetingOutcomeType, string> = {
  on: "Serve on",
  off: "Serve off",
  rollout: "Roll out to a percentage",
};

export function TargetingRuleEditor({
  rule,
  index,
  isFirst,
  isLast,
  onOutcomeChange,
  onPercentageChange,
  onConditionChange,
  onAddCondition,
  onRemoveCondition,
  onMove,
  onRemove,
}: TargetingRuleEditorProps) {
  const ruleNumber = index + 1;
  return (
    <li className="border-border bg-card space-y-3 rounded-lg border p-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">Rule {ruleNumber}</h4>
        <div className="flex items-center gap-1">
          <Button
            aria-label={`Move rule ${ruleNumber} up`}
            disabled={isFirst}
            onClick={() => onMove(-1)}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <ArrowUp aria-hidden="true" className="size-4" />
          </Button>
          <Button
            aria-label={`Move rule ${ruleNumber} down`}
            disabled={isLast}
            onClick={() => onMove(1)}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <ArrowDown aria-hidden="true" className="size-4" />
          </Button>
          <Button
            aria-label={`Remove rule ${ruleNumber}`}
            className="hover:text-destructive"
            onClick={onRemove}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        {rule.conditions.map((condition, conditionIndex) => (
          <div className="flex flex-wrap items-center gap-2" key={condition.id}>
            <span className="text-muted-foreground w-10 text-xs font-medium uppercase">
              {conditionIndex === 0 ? "If" : "And"}
            </span>
            <Input
              aria-label={`Rule ${ruleNumber} attribute`}
              className="h-9 w-36"
              onChange={(event) =>
                onConditionChange(condition.id, { attribute: event.target.value })
              }
              placeholder="attribute, e.g. country"
              value={condition.attribute}
            />
            <Select
              onValueChange={(value) =>
                onConditionChange(condition.id, { operator: value as TargetingOperator })
              }
              value={condition.operator}
            >
              <SelectTrigger aria-label={`Rule ${ruleNumber} operator`} size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(operatorLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              aria-label={`Rule ${ruleNumber} values`}
              className="h-9 min-w-40 flex-1"
              onChange={(event) => onConditionChange(condition.id, { values: event.target.value })}
              placeholder="values, comma separated"
              value={condition.values}
            />
            <Button
              aria-label={`Remove condition ${conditionIndex + 1} from rule ${ruleNumber}`}
              disabled={rule.conditions.length === 1}
              onClick={() => onRemoveCondition(condition.id)}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <Trash2 aria-hidden="true" className="size-4" />
            </Button>
          </div>
        ))}
        <Button onClick={onAddCondition} size="sm" type="button" variant="ghost">
          <Plus aria-hidden="true" className="size-4" />
          Add condition
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground w-10 text-xs font-medium uppercase">Then</span>
        <Select
          onValueChange={(value) => onOutcomeChange(value as TargetingOutcomeType)}
          value={rule.outcomeType}
        >
          <SelectTrigger aria-label={`Rule ${ruleNumber} outcome`} size="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(outcomeLabels).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {rule.outcomeType === "rollout" && (
          <label className="flex items-center gap-2 text-sm">
            <Input
              aria-label={`Rule ${ruleNumber} rollout percentage`}
              className="h-9 w-20"
              inputMode="decimal"
              onChange={(event) => onPercentageChange(event.target.value)}
              value={rule.percentage}
            />
            %
          </label>
        )}
      </div>
    </li>
  );
}
