import { Plus } from "lucide-react";

import { useTargetingEditor } from "../hooks/use-targeting-editor.js";
import type { TargetingDialogProps, TargetingEditorProps } from "./targeting-dialog.types.js";
import { TargetingRuleEditor } from "./targeting-rule-editor.js";
import { TargetingTestPanel } from "./targeting-test-panel.js";
import { Button } from "./ui/button.js";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog.js";
import { Input } from "./ui/input.js";
import { Textarea } from "./ui/textarea.js";

function TargetingEditor({ organizationId, toggle, environment, onClose }: TargetingEditorProps) {
  const editor = useTargetingEditor(organizationId, toggle, environment, onClose);
  const { draft } = editor;
  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-lg font-semibold">Targeting</DialogTitle>
        <DialogDescription className="text-muted-foreground text-sm">
          {toggle.name} is {toggle.enabled ? "on" : "off"} in {environment.name}. Turning the toggle
          off always overrides targeting. Rules are checked top to bottom.
        </DialogDescription>
      </DialogHeader>

      <div className="-mx-1 space-y-5 overflow-y-auto px-1 py-1">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Always on for these user keys
            <Textarea
              className="min-h-20 font-mono text-xs"
              onChange={(event) => editor.setDraft({ ...draft, allowKeys: event.target.value })}
              placeholder="One user key per line"
              value={draft.allowKeys}
            />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Always off for these user keys
            <Textarea
              className="min-h-20 font-mono text-xs"
              onChange={(event) => editor.setDraft({ ...draft, denyKeys: event.target.value })}
              placeholder="One user key per line"
              value={draft.denyKeys}
            />
          </label>
        </div>

        <section aria-labelledby="targeting-rules-title" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold" id="targeting-rules-title">
              Rules
            </h3>
            <Button onClick={editor.addRule} size="sm" type="button" variant="outline">
              <Plus aria-hidden="true" className="size-4" />
              Add rule
            </Button>
          </div>
          {draft.rules.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No rules. Everyone not on a list gets the default rollout below.
            </p>
          ) : (
            <ol className="space-y-3">
              {draft.rules.map((rule, index) => (
                <TargetingRuleEditor
                  index={index}
                  isFirst={index === 0}
                  isLast={index === draft.rules.length - 1}
                  key={rule.id}
                  onAddCondition={() => editor.addCondition(rule.id)}
                  onConditionChange={(conditionId, patch) =>
                    editor.changeCondition(rule.id, conditionId, patch)
                  }
                  onMove={(direction) => editor.moveRule(rule.id, direction)}
                  onOutcomeChange={(outcomeType) => editor.setOutcome(rule.id, outcomeType)}
                  onPercentageChange={(percentage) => editor.setPercentage(rule.id, percentage)}
                  onRemove={() => editor.removeRule(rule.id)}
                  onRemoveCondition={(conditionId) => editor.removeCondition(rule.id, conditionId)}
                  rule={rule}
                />
              ))}
            </ol>
          )}
        </section>

        <label className="flex flex-wrap items-center gap-4 text-sm font-medium">
          Default rollout for everyone else
          <span className="flex items-center gap-2">
            <Input
              aria-label="Default rollout percentage"
              className="h-9 w-24"
              inputMode="decimal"
              onChange={(event) =>
                editor.setDraft({ ...draft, defaultRollout: event.target.value })
              }
              value={draft.defaultRollout}
            />
            %
          </span>
        </label>

        <TargetingTestPanel
          attributes={editor.testAttributes}
          errorMessage={editor.testError}
          isPending={editor.isTesting}
          onAttributesChange={editor.setTestAttributes}
          onTest={editor.test}
          onUserKeyChange={editor.setTestKey}
          result={editor.testResult}
          userKey={editor.testKey}
        />

        {editor.formError && (
          <p className="text-destructive text-sm" role="alert">
            {editor.formError}
          </p>
        )}
      </div>

      <DialogFooter className="sm:justify-between">
        <Button onClick={editor.reset} type="button" variant="ghost">
          Reset to everyone
        </Button>
        <div className="flex gap-2">
          <Button onClick={onClose} type="button" variant="outline">
            Cancel
          </Button>
          <Button disabled={editor.isSaving} onClick={editor.save} type="button">
            {editor.isSaving ? "Saving…" : "Save targeting"}
          </Button>
        </div>
      </DialogFooter>
    </>
  );
}

export function TargetingDialog({
  organizationId,
  toggle,
  environment,
  onClose,
}: TargetingDialogProps) {
  return (
    <Dialog open={Boolean(toggle)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100vh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden border-0 sm:max-w-3xl">
        {toggle && environment && (
          <TargetingEditor
            environment={environment}
            key={`${toggle.id}:${environment.id}`}
            onClose={onClose}
            organizationId={organizationId}
            toggle={toggle}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
