import type { RotateSdkKeyDialogProps } from "./feature-toggle-panel.types.js";
import { Button } from "./ui/button.js";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog.js";

export function RotateSdkKeyDialog({
  open,
  onOpenChange,
  isPending,
  onConfirm,
}: RotateSdkKeyDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-0">
        <DialogHeader>
          <DialogTitle>Rotate workspace SDK key?</DialogTitle>
          <DialogDescription>
            The current key will stop working immediately. Update any integrations using it.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            className="border-primary/30 text-primary bg-secondary hover:bg-accent"
            onClick={() => onOpenChange(false)}
            variant="outline"
          >
            Cancel
          </Button>
          <Button disabled={isPending} onClick={onConfirm}>
            {isPending ? "Rotating…" : "Rotate key"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
