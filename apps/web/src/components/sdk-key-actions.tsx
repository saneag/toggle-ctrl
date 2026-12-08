import { RotateCw, Trash2 } from "lucide-react";

import type { SdkKeyActionsProps } from "./sdk-key.types.js";
import { Button } from "./ui/button.js";

export function SdkKeyActions({ sdkKey, isAdmin, onRotate, onRevoke }: SdkKeyActionsProps) {
  if (!isAdmin) return null;
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        aria-label={`Rotate ${sdkKey.label ?? sdkKey.type.toLowerCase()} key`}
        disabled={sdkKey.expiresAt !== null}
        onClick={() => onRotate(sdkKey)}
        size="sm"
        variant="outline"
      >
        <RotateCw aria-hidden="true" className="size-4" />
        Rotate
      </Button>
      <Button
        aria-label={`Revoke ${sdkKey.label ?? sdkKey.type.toLowerCase()} key`}
        onClick={() => onRevoke(sdkKey)}
        size="sm"
        variant="outline"
      >
        <Trash2 aria-hidden="true" className="size-4" />
        Revoke
      </Button>
    </div>
  );
}
