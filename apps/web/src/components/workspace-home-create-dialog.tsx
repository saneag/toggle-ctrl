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
import type { WorkspaceHomeCreateDialogProps } from "./workspace-home.types.js";

export function WorkspaceHomeCreateDialog({
  open,
  onOpenChange,
  name,
  onNameChange,
  isPending,
  onSubmit,
}: WorkspaceHomeCreateDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-0">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Create workspace</DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            Choose a name for your new workspace.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={onSubmit}>
          <label className="block space-y-2 text-sm font-medium" htmlFor="workspace-name">
            <span className="block">Workspace name</span>
            <Input
              autoFocus
              className="bg-[#f4f4f5]"
              id="workspace-name"
              maxLength={80}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder="e.g. Acme"
              value={name}
            />
          </label>
          <DialogFooter>
            <Button
              className="border-border text-card-foreground bg-[#f4f4f5] hover:bg-[#e9e9eb]"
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
