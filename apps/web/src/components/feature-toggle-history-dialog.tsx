import { featureToggleDateFormatter as dateFormatter } from "./feature-toggle-format.js";
import type { FeatureToggleHistoryDialogProps } from "./feature-toggle-panel.types.js";
import { Button } from "./ui/button.js";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog.js";

export function FeatureToggleHistoryDialog({
  toggle,
  historyQuery,
  onClose,
}: FeatureToggleHistoryDialogProps) {
  return (
    <Dialog open={Boolean(toggle)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="border-0">
        <DialogHeader>
          <DialogTitle>Change history</DialogTitle>
          <DialogDescription>{toggle?.name}</DialogDescription>
        </DialogHeader>
        {historyQuery.isPending ? (
          <p className="text-muted-foreground text-sm" role="status">
            Loading history…
          </p>
        ) : historyQuery.isError ? (
          <p className="text-destructive text-sm" role="alert">
            {historyQuery.error.message}
          </p>
        ) : (
          <ol className="max-h-80 space-y-4 overflow-y-auto">
            {(historyQuery.data ?? []).map((event) => {
              const actionLabel =
                event.action === "DELETE" || event.action === "ARCHIVE"
                  ? "deleted"
                  : event.action.toLowerCase();
              return (
                <li className="border-primary border-l-2 pl-3" key={event.id}>
                  <p className="text-sm font-medium">
                    {actionLabel} by {event.actor}
                    <span className="text-muted-foreground font-normal">
                      {" · "}
                      {event.environmentName ?? "Workspace"}
                    </span>
                  </p>
                  <time className="text-muted-foreground text-xs" dateTime={event.createdAt}>
                    {dateFormatter.format(new Date(event.createdAt))}
                  </time>
                  {event.beforeState &&
                    event.afterState &&
                    JSON.stringify(event.beforeState.targeting ?? null) !==
                      JSON.stringify(event.afterState.targeting ?? null) && (
                      <p className="text-primary mt-1 text-xs font-medium">Targeting changed</p>
                    )}
                  {event.afterState && (
                    <p className="text-muted-foreground mt-1 text-xs">
                      {event.afterState.name}
                      {event.afterState.enabled === undefined
                        ? ""
                        : ` · ${event.afterState.enabled ? "On" : "Off"}`}
                      {event.afterState.description ? ` · ${event.afterState.description}` : ""}
                    </p>
                  )}
                  {event.beforeState && event.action !== "ARCHIVE" && event.action !== "DELETE" && (
                    <p className="text-muted-foreground mt-1 text-xs">
                      Previous: {event.beforeState.name}
                      {event.beforeState.enabled === undefined
                        ? ""
                        : ` · ${event.beforeState.enabled ? "On" : "Off"}`}
                      {event.beforeState.description ? ` · ${event.beforeState.description}` : ""}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        <DialogFooter>
          <Button
            className="border-primary/30 text-primary bg-secondary hover:bg-accent"
            onClick={onClose}
            variant="outline"
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
