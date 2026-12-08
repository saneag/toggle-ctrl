import { TriangleAlert } from "lucide-react";

import { SdkKeyActions } from "./sdk-key-actions.js";
import { formatKeyDate, keyTitle } from "./sdk-key-format.js";
import type { SdkServerKeyListProps } from "./sdk-key.types.js";
import { Badge } from "./ui/badge.js";

export function SdkServerKeyList({ keys, isAdmin, onRotate, onRevoke }: SdkServerKeyListProps) {
  return (
    <section aria-labelledby="server-keys-title" className="space-y-3">
      <div>
        <h3 className="font-semibold" id="server-keys-title">
          Server keys
        </h3>
        <p className="text-muted-foreground text-xs">
          Secret keys for your backend. They also download targeting rules, so never put them in a
          browser or mobile app.
        </p>
      </div>
      {keys.length === 0 ? (
        <p className="text-muted-foreground border-border rounded-xl border p-4 text-sm">
          No server keys yet.
        </p>
      ) : (
        <ul className="divide-border border-border bg-card divide-y rounded-xl border">
          {keys.map((sdkKey) => (
            <li className="flex flex-wrap items-center justify-between gap-3 p-4" key={sdkKey.id}>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{keyTitle(sdkKey)}</span>
                  <code className="text-muted-foreground text-xs">
                    tc_server_…{sdkKey.secretHint}
                  </code>
                  {sdkKey.expiresAt && (
                    <Badge variant="outline">Expires {formatKeyDate(sdkKey.expiresAt, "")}</Badge>
                  )}
                </div>
                <p className="text-muted-foreground text-xs">
                  Created by {sdkKey.createdBy ?? "a removed user"} on{" "}
                  {formatKeyDate(sdkKey.createdAt, "")}. Last used:{" "}
                  {formatKeyDate(sdkKey.lastUsedAt, "never")}.
                </p>
                {sdkKey.usedFromBrowser && (
                  <p className="text-destructive flex items-center gap-1 text-xs" role="alert">
                    <TriangleAlert aria-hidden="true" className="size-3.5" />
                    Used from a browser. Rotate it.
                  </p>
                )}
              </div>
              <SdkKeyActions
                isAdmin={isAdmin}
                onRevoke={onRevoke}
                onRotate={onRotate}
                sdkKey={sdkKey}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
