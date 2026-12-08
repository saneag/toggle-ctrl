import type { FeatureToggleFormDialogProps } from "./feature-toggle-panel.types.js";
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
import { Switch } from "./ui/switch.js";
import { Textarea } from "./ui/textarea.js";

export function FeatureToggleFormDialog({
  open,
  onOpenChange,
  isEditing,
  name,
  onNameChange,
  description,
  onDescriptionChange,
  enabled,
  onEnabledChange,
  environmentName,
  canEnable,
  formError,
  isPending,
  onSubmit,
}: FeatureToggleFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-0">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            {isEditing ? "Edit feature toggle" : "Create feature toggle"}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            Use lowercase letters and numbers, separated by hyphens. For example:{" "}
            test-feature-toggle. Each active toggle in this workspace must have a unique name.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={onSubmit}>
          <label className="block space-y-2 text-sm font-medium" htmlFor="feature-toggle-name">
            <span className="block">Toggle name</span>
            <Input
              autoFocus
              autoCapitalize="none"
              id="feature-toggle-name"
              maxLength={120}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder="test-feature-toggle"
              value={name}
            />
          </label>
          <label
            className="block space-y-2 text-sm font-medium"
            htmlFor="feature-toggle-description"
          >
            <span className="block">
              Description <span className="text-muted-foreground font-normal">(optional)</span>
            </span>
            <Textarea
              id="feature-toggle-description"
              maxLength={500}
              onChange={(event) => onDescriptionChange(event.target.value)}
              placeholder="What does this toggle control?"
              value={description}
            />
          </label>
          {!isEditing && (
            <div className="border-border flex items-center justify-between rounded-md border p-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">Start enabled</p>
                <p className="text-muted-foreground text-xs">
                  {canEnable
                    ? `Turn this on to enable the feature in ${environmentName} immediately.`
                    : `Only admins can enable a toggle in ${environmentName}.`}
                </p>
              </div>
              <Switch
                aria-label="Start enabled"
                checked={enabled}
                disabled={!canEnable}
                onCheckedChange={onEnabledChange}
              />
            </div>
          )}
          {formError && (
            <p className="text-destructive text-sm" role="alert">
              {formError}
            </p>
          )}
          <DialogFooter>
            <Button
              className="border-primary/30 text-primary bg-secondary hover:bg-accent"
              onClick={() => onOpenChange(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
            <Button disabled={isPending} type="submit">
              {isPending ? "Saving…" : isEditing ? "Save changes" : "Create toggle"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
