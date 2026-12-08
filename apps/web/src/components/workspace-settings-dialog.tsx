import type { WorkspaceColor, WorkspaceIcon } from "../types.js";
import type { WorkspaceSettingsDialogProps } from "./dashboard.types.js";
import { EnvironmentsSection } from "./environments-section.js";
import { TransferOwnershipSection } from "./transfer-ownership-section.js";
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
import { workspaceColorStyles, workspaceIcons } from "./workspace-appearance.js";

export function WorkspaceSettingsDialog({
  open,
  onOpenChange,
  organization,
  name,
  onNameChange,
  icon,
  onIconChange,
  color,
  onColorChange,
  isPending,
  onSubmit,
}: WorkspaceSettingsDialogProps) {
  return (
    <Dialog open={open && Boolean(organization)} onOpenChange={onOpenChange}>
      {organization && (
        <DialogContent className="max-h-[calc(100vh-2rem)] overflow-y-auto border-0 sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold">Workspace settings</DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm">
              Update the name and icon shown across your workspace.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              onSubmit();
            }}
          >
            <label className="block space-y-2 text-sm font-medium" htmlFor="edit-workspace-name">
              <span className="block">Workspace name</span>
              <Input
                autoFocus
                id="edit-workspace-name"
                maxLength={80}
                onChange={(event) => onNameChange(event.target.value)}
                value={name}
              />
            </label>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Workspace icon</legend>
              <div className="grid grid-cols-7 gap-2">
                {(
                  Object.entries(workspaceIcons) as [
                    WorkspaceIcon,
                    (typeof workspaceIcons)[WorkspaceIcon],
                  ][]
                ).map(([key, Icon]) => (
                  <Button
                    aria-label={`${key} icon`}
                    aria-pressed={icon === key}
                    className={`border-border bg-card text-foreground hover:bg-accent ${
                      icon === key ? "ring-primary ring-2" : ""
                    }`}
                    key={key}
                    onClick={() => onIconChange(key)}
                    size="icon"
                    type="button"
                    variant="outline"
                  >
                    <Icon aria-hidden="true" className="size-4" />
                  </Button>
                ))}
              </div>
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Workspace color</legend>
              <div className="flex flex-wrap gap-2">
                {Object.entries(workspaceColorStyles).map(([key, styles]) => (
                  <Button
                    aria-label={`${key} workspace color`}
                    aria-pressed={color === key}
                    className={`border-border bg-card hover:bg-accent ${
                      color === key ? "ring-primary ring-2" : ""
                    }`}
                    key={key}
                    onClick={() => onColorChange(key as WorkspaceColor)}
                    size="icon"
                    title={`${key.charAt(0).toUpperCase()}${key.slice(1)}`}
                    type="button"
                    variant="outline"
                  >
                    <span className={`${styles.swatch} size-4 rounded-full`} />
                  </Button>
                ))}
              </div>
            </fieldset>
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
                {isPending ? "Saving…" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
          {organization.role === "ADMIN" && (
            <>
              <fieldset
                className="border-border min-w-0 border-t pt-5"
                disabled={organization.readOnly}
              >
                <EnvironmentsSection organizationId={organization.id} />
              </fieldset>
              <div className="border-border border-t pt-5">
                <TransferOwnershipSection
                  organization={organization}
                  onTransferred={() => onOpenChange(false)}
                />
              </div>
            </>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}
