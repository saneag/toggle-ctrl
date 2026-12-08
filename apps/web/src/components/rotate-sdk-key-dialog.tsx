import { useState } from "react";

import type { RotateSdkKeyDialogProps } from "./sdk-key.types.js";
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

function RotateForm({ sdkKey, isPending, onConfirm, onClose }: RotateSdkKeyDialogProps) {
  const [immediately, setImmediately] = useState(false);
  if (!sdkKey) return null;
  return (
    <>
      <DialogHeader>
        <DialogTitle>Rotate this {sdkKey.type.toLowerCase()} key?</DialogTitle>
        <DialogDescription>
          A replacement key with the same settings is created. The current key keeps working for 24
          hours so you can update your apps.
        </DialogDescription>
      </DialogHeader>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={immediately}
          onCheckedChange={(checked) => setImmediately(checked === true)}
        />
        Revoke the old key immediately
      </label>
      <DialogFooter>
        <Button onClick={onClose} type="button" variant="outline">
          Cancel
        </Button>
        <Button disabled={isPending} onClick={() => onConfirm(immediately)}>
          {isPending ? "Rotating…" : "Rotate key"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function RotateSdkKeyDialog(props: RotateSdkKeyDialogProps) {
  return (
    <Dialog open={Boolean(props.sdkKey)} onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent className="border-0">
        <RotateForm key={props.sdkKey?.id} {...props} />
      </DialogContent>
    </Dialog>
  );
}
