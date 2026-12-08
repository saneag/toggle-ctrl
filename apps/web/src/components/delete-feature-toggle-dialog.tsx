import type { DeleteFeatureToggleDialogProps } from "./feature-toggle-panel.types.js";
import { Button } from "./ui/button.js";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog.js";

export function DeleteFeatureToggleDialog({
  toggle,
  environments,
  isPending,
  onConfirm,
  onClose,
}: DeleteFeatureToggleDialogProps) {
  const enabledEnvironments = toggle
    ? environments.filter((environment) =>
        toggle.states.some((state) => state.environmentId === environment.id && state.enabled),
      )
    : [];

  return (
    <Dialog open={Boolean(toggle)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="border-0">
        <DialogHeader>
          <DialogTitle>Delete {toggle?.name}?</DialogTitle>
          <DialogDescription>
            Delete {toggle?.name}? It is turned off in every environment and can be restored for 7
            days.
          </DialogDescription>
        </DialogHeader>
        {enabledEnvironments.length > 0 && (
          <div className="text-sm">
            <p className="font-medium">It is currently on in:</p>
            <ul className="text-muted-foreground mt-1 list-disc pl-5">
              {enabledEnvironments.map((environment) => (
                <li key={environment.id}>{environment.name}</li>
              ))}
            </ul>
          </div>
        )}
        <DialogFooter>
          <Button onClick={onClose} type="button" variant="outline">
            Cancel
          </Button>
          <Button
            disabled={isPending}
            onClick={() => toggle && onConfirm(toggle)}
            type="button"
            variant="destructive"
          >
            {isPending ? "Deleting…" : "Delete toggle"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
