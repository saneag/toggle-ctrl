import { useState } from "react";

import { Clipboard } from "lucide-react";

import { copyText } from "../utils/copy-text.js";
import type { SdkKeyRevealDialogProps } from "./sdk-key.types.js";
import { Button } from "./ui/button.js";
import { Checkbox } from "./ui/checkbox.js";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog.js";
import { Input } from "./ui/input.js";

function RevealForm({ sdkKey, onDone }: SdkKeyRevealDialogProps) {
  const [confirmed, setConfirmed] = useState(false);
  if (!sdkKey) return null;
  return (
    <>
      <DialogHeader>
        <DialogTitle>Copy your new server key</DialogTitle>
        <DialogDescription>
          Copy this key now. You won&apos;t be able to see it again.
        </DialogDescription>
      </DialogHeader>
      <div className="flex gap-2">
        <Input
          aria-label="New server key"
          className="font-mono text-xs"
          readOnly
          value={sdkKey.key}
        />
        <Button
          aria-label="Copy server key"
          onClick={() => void copyText(sdkKey.key, "Server key")}
          size="icon"
          variant="outline"
        >
          <Clipboard aria-hidden="true" className="size-4" />
        </Button>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={confirmed}
          onCheckedChange={(checked) => setConfirmed(checked === true)}
        />
        I copied this key
      </label>
      <DialogFooter>
        <Button disabled={!confirmed} onClick={onDone}>
          Done
        </Button>
      </DialogFooter>
    </>
  );
}

// Only the Done button closes this dialog, so a click outside cannot hide the key before it is copied.
export function SdkKeyRevealDialog(props: SdkKeyRevealDialogProps) {
  return (
    <Dialog open={Boolean(props.sdkKey)}>
      <DialogContent
        className="border-0"
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <RevealForm key={props.sdkKey?.id} {...props} />
      </DialogContent>
    </Dialog>
  );
}
