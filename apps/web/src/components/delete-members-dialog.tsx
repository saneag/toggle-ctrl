import type { DeleteMembersDialogProps } from "./members-panel.types.js";
import { Button } from "./ui/button.js";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog.js";

export function DeleteMembersDialog({
  open,
  onOpenChange,
  selectedCount,
  isRemoving,
  onConfirm,
}: DeleteMembersDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isRemoving) onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="border-0">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            Delete {selectedCount === 1 ? "member" : `${selectedCount} members`}?
          </DialogTitle>
          <DialogDescription>
            Selected members will lose access or have pending invitations canceled. This action
            can’t be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            className="border-border bg-card text-foreground hover:bg-accent"
            disabled={isRemoving}
            onClick={() => onOpenChange(false)}
            type="button"
            variant="outline"
          >
            Cancel
          </Button>
          <Button
            disabled={isRemoving || selectedCount === 0}
            onClick={onConfirm}
            type="button"
            variant="destructive"
          >
            {isRemoving ? "Deleting…" : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
