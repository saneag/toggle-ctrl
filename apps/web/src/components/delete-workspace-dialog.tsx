import type { DeleteWorkspaceDialogProps } from "./dashboard.types.js";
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

export function DeleteWorkspaceDialog({
  open,
  onOpenChange,
  organization,
  confirmationName,
  onConfirmationNameChange,
  isPending,
  onConfirm,
}: DeleteWorkspaceDialogProps) {
  return (
    <Dialog
      open={open && Boolean(organization)}
      onOpenChange={(nextOpen) => {
        if (isPending) return;
        onOpenChange(nextOpen);
        if (!nextOpen) onConfirmationNameChange("");
      }}
    >
      {organization && (
        <DialogContent className="border-0">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold">Delete workspace?</DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm">
              This permanently deletes this workspace and removes its members’ access. To continue,
              enter the workspace name exactly as shown.
            </DialogDescription>
          </DialogHeader>
          <label className="block space-y-2 text-sm font-medium" htmlFor="delete-workspace-name">
            <span className="block">Workspace name</span>
            <Input
              autoFocus
              id="delete-workspace-name"
              onChange={(event) => onConfirmationNameChange(event.target.value)}
              value={confirmationName}
            />
          </label>
          <DialogFooter>
            <Button
              className="border-border bg-card text-foreground hover:bg-accent"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
            <Button
              disabled={confirmationName !== organization.name || isPending}
              onClick={onConfirm}
              type="button"
              variant="destructive"
            >
              {isPending ? "Deleting…" : "Delete workspace"}
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
