import { describeReason } from "../utils/targeting-draft.js";
import type { TargetingTestPanelProps } from "./targeting-dialog.types.js";
import { Badge } from "./ui/badge.js";
import { Button } from "./ui/button.js";
import { Input } from "./ui/input.js";
import { Textarea } from "./ui/textarea.js";

export function TargetingTestPanel({
  userKey,
  onUserKeyChange,
  attributes,
  onAttributesChange,
  isPending,
  result,
  errorMessage,
  onTest,
}: TargetingTestPanelProps) {
  return (
    <section
      aria-labelledby="targeting-test-title"
      className="bg-secondary/50 space-y-3 rounded-lg p-4"
    >
      <div>
        <h3 className="text-sm font-semibold" id="targeting-test-title">
          Test a user
        </h3>
        <p className="text-muted-foreground text-xs">
          Check what this user would get with the targeting above, before you save it.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-2 text-sm font-medium">
          User key
          <Input
            onChange={(event) => onUserKeyChange(event.target.value)}
            placeholder="e.g. user-123"
            value={userKey}
          />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium">
          Attributes (one per line)
          <Textarea
            className="min-h-16 font-mono text-xs"
            onChange={(event) => onAttributesChange(event.target.value)}
            placeholder={"country=US\nplan=pro"}
            value={attributes}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={isPending} onClick={onTest} type="button" variant="outline">
          {isPending ? "Testing…" : "Test user"}
        </Button>
        {result && (
          <p className="flex flex-wrap items-center gap-2 text-sm" role="status">
            <Badge variant={result.value ? "default" : "outline"}>
              {result.value ? "On" : "Off"}
            </Badge>
            {describeReason(result)}
          </p>
        )}
        {errorMessage && (
          <p className="text-destructive text-sm" role="alert">
            {errorMessage}
          </p>
        )}
      </div>
    </section>
  );
}
