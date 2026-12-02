import { Clipboard, Copy, RotateCw } from "lucide-react";
import { toast } from "sonner";

import type { FeatureToggleSdkKeyCardProps } from "./feature-toggle-panel.types.js";
import { Button } from "./ui/button.js";
import { Input } from "./ui/input.js";

export function FeatureToggleSdkKeyCard({
  organizationId,
  sdkKeyQuery,
  isRotating,
  onRotate,
}: FeatureToggleSdkKeyCardProps) {
  async function copySdkKey() {
    const key = sdkKeyQuery.data?.key;
    if (!key) return;
    try {
      await navigator.clipboard.writeText(key);
      toast.success("SDK key copied.");
    } catch {
      toast.error("Could not copy the SDK key.");
    }
  }

  async function copyEndpoint() {
    try {
      await navigator.clipboard.writeText(
        `/api/public/workspaces/${organizationId}/feature-toggles`,
      );
      toast.success("Endpoint copied.");
    } catch {
      toast.error("Could not copy the endpoint.");
    }
  }

  return (
    <section className="border-border bg-card rounded-xl border p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Client SDK key</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Read-only key for fetching this workspace’s active toggles.
          </p>
        </div>
        <Button disabled={isRotating} onClick={onRotate} size="sm">
          <RotateCw aria-hidden="true" className="size-4" />
          Rotate key
        </Button>
      </div>
      {sdkKeyQuery.isPending ? (
        <p className="text-muted-foreground mt-4 text-sm" role="status">
          Loading SDK key…
        </p>
      ) : sdkKeyQuery.isError ? (
        <p className="text-destructive mt-4 text-sm" role="alert">
          {sdkKeyQuery.error.message}
        </p>
      ) : (
        sdkKeyQuery.data && (
          <div className="mt-4 space-y-3">
            <div className="flex gap-2">
              <Input
                aria-label="Workspace SDK key"
                className="font-mono text-xs"
                readOnly
                value={sdkKeyQuery.data.key}
              />
              <Button
                aria-label="Copy SDK key"
                className="border-border bg-card text-card-foreground hover:bg-accent"
                onClick={() => void copySdkKey()}
                size="icon"
                variant="outline"
              >
                <Clipboard aria-hidden="true" className="size-4" />
              </Button>
            </div>
            <div className="flex min-w-0 items-center gap-1.5">
              <code className="text-muted-foreground min-w-0 text-xs break-all">
                GET /api/public/workspaces/{organizationId}/feature-toggles
              </code>
              <Button
                aria-label="Copy endpoint"
                className="text-muted-foreground hover:text-foreground shrink-0"
                onClick={() => void copyEndpoint()}
                size="icon-xs"
                variant="ghost"
              >
                <Copy aria-hidden="true" className="size-3" />
              </Button>
            </div>
          </div>
        )
      )}
    </section>
  );
}
