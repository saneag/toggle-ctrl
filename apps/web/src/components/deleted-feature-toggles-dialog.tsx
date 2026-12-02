import { RotateCcw } from "lucide-react";

import type { DeletedFeatureToggle } from "../types.js";
import { featureToggleDateFormatter as dateFormatter } from "./feature-toggle-format.js";
import type { DeletedFeatureTogglesDialogProps } from "./feature-toggle-panel.types.js";
import { Badge } from "./ui/badge.js";
import { Button } from "./ui/button.js";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog.js";

export function DeletedFeatureTogglesDialog({
  open,
  onOpenChange,
  deletedQuery,
  canManage,
  isRestoring,
  onRestore,
}: DeletedFeatureTogglesDialogProps) {
  const deletedToggles: DeletedFeatureToggle[] = deletedQuery.data ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl border-0">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">Deleted feature toggles</DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            Toggles are turned off when deleted. Restore them within 7 days before they are
            permanently removed.
          </DialogDescription>
        </DialogHeader>
        {deletedQuery.isPending ? (
          <div
            className="border-border bg-card text-muted-foreground rounded-xl border p-6 text-center text-sm"
            role="status"
          >
            Loading deleted feature toggles…
          </div>
        ) : deletedQuery.isError ? (
          <div className="border-border bg-card rounded-xl border p-6 text-center">
            <p className="text-destructive text-sm" role="alert">
              {deletedQuery.error.message}
            </p>
            <Button className="mt-3" onClick={() => void deletedQuery.refetch()} variant="outline">
              Try again
            </Button>
          </div>
        ) : deletedToggles.length === 0 ? (
          <div className="border-border bg-card text-muted-foreground rounded-xl border p-6 text-center text-sm">
            No deleted feature toggles are waiting to be restored.
          </div>
        ) : (
          <div className="bg-secondary/50 max-h-[24rem] overflow-y-auto rounded-xl">
            <ul className="divide-border divide-y">
              {deletedToggles.map((toggle) => {
                const restoreUntil = new Date(
                  new Date(toggle.deletedAt).getTime() + 7 * 24 * 60 * 60 * 1000,
                );
                return (
                  <li
                    className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                    key={toggle.id}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{toggle.name}</h3>
                        <Badge variant="outline">Deleted</Badge>
                      </div>
                      <p className="text-muted-foreground mt-1 text-sm">
                        {toggle.description || "No description"}
                      </p>
                      <p className="text-muted-foreground mt-2 text-xs">
                        Deleted by {toggle.deletedBy} ·{" "}
                        {dateFormatter.format(new Date(toggle.deletedAt))}
                        {" · "}Available to restore until {dateFormatter.format(restoreUntil)}
                      </p>
                    </div>
                    {canManage && (
                      <Button
                        aria-label={`Restore ${toggle.name}`}
                        disabled={isRestoring}
                        onClick={() => onRestore(toggle.id)}
                        size="sm"
                        variant="outline"
                      >
                        <RotateCcw aria-hidden="true" className="size-4" />
                        Restore
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <DialogFooter>
          <Button
            className="border-primary/30 text-primary bg-secondary hover:bg-accent"
            onClick={() => onOpenChange(false)}
            variant="outline"
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
