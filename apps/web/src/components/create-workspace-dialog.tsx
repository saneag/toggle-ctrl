import type { CreateWorkspaceDialogProps } from "./dashboard.types.js";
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

export function CreateWorkspaceDialog({
  open,
  onOpenChange,
  name,
  onNameChange,
  isPending,
  onSubmit,
}: CreateWorkspaceDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create workspace</DialogTitle>
          <DialogDescription>Choose a name for your new workspace.</DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={onSubmit}>
          <label className="block space-y-2 text-sm font-medium" htmlFor="workspace-name">
            <span className="block">Workspace name</span>
            <Input
              autoFocus
              className="bg-secondary hover:bg-accent"
              id="workspace-name"
              maxLength={80}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder="e.g. Acme"
              value={name}
            />
          </label>
          <DialogFooter>
            <Button
              className="border-border text-foreground bg-secondary hover:bg-accent"
              onClick={() => onOpenChange(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
            <Button disabled={!name.trim() || isPending} type="submit">
              {isPending ? "Creating…" : "Create workspace"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
