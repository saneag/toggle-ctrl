import { useState } from "react";

import { Clipboard } from "lucide-react";

import { copyText } from "../utils/copy-text.js";
import { SdkKeyActions } from "./sdk-key-actions.js";
import { formatKeyDate, keyTitle } from "./sdk-key-format.js";
import type { SdkClientKeyCardProps } from "./sdk-key.types.js";
import { Badge } from "./ui/badge.js";
import { Button } from "./ui/button.js";
import { Input } from "./ui/input.js";
import { Textarea } from "./ui/textarea.js";

export function SdkClientKeyCard({
  sdkKey,
  isAdmin,
  isSaving,
  onSaveOrigins,
  onRotate,
  onRevoke,
}: SdkClientKeyCardProps) {
  const [origins, setOrigins] = useState(sdkKey.allowedOrigins.join("\n"));

  function save() {
    const list = origins
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    onSaveOrigins(sdkKey, list);
  }

  return (
    <article className="border-border bg-card space-y-3 rounded-xl border p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">{keyTitle(sdkKey)}</h3>
          <Badge variant="secondary">Public</Badge>
          {sdkKey.expiresAt && (
            <Badge variant="outline">Expires {formatKeyDate(sdkKey.expiresAt, "")}</Badge>
          )}
        </div>
        <SdkKeyActions isAdmin={isAdmin} onRevoke={onRevoke} onRotate={onRotate} sdkKey={sdkKey} />
      </div>
      <div className="flex gap-2">
        <Input
          aria-label={`${keyTitle(sdkKey)} value`}
          className="font-mono text-xs"
          readOnly
          value={sdkKey.key ?? ""}
        />
        <Button
          aria-label={`Copy ${keyTitle(sdkKey)}`}
          onClick={() => void copyText(sdkKey.key ?? "", "Client key")}
          size="icon"
          variant="outline"
        >
          <Clipboard aria-hidden="true" className="size-4" />
        </Button>
      </div>
      <p className="text-muted-foreground text-xs">
        Last used: {formatKeyDate(sdkKey.lastUsedAt, "never")}
      </p>
      <div className="space-y-2">
        <label className="block text-sm font-medium" htmlFor={`origins-${sdkKey.id}`}>
          Allowed origins
        </label>
        <Textarea
          id={`origins-${sdkKey.id}`}
          onChange={(event) => setOrigins(event.target.value)}
          placeholder={"https://app.example.com\nhttps://*.example.com"}
          readOnly={!isAdmin}
          value={origins}
        />
        <p className="text-muted-foreground text-xs">
          One origin per line. Leave empty to allow any origin. This stops other websites from using
          your key in a browser. It does not stop scripts or servers, because client keys are
          public.
        </p>
        {isAdmin && (
          <Button disabled={isSaving} onClick={save} size="sm">
            {isSaving ? "Saving…" : "Save origins"}
          </Button>
        )}
      </div>
    </article>
  );
}
