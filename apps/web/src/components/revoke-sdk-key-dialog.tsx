import type { RevokeSdkKeyDialogProps } from "./sdk-key.types.js";
import { Button } from "./ui/button.js";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog.js";

export function RevokeSdkKeyDialog({
  sdkKey,
  isPending,
  onConfirm,
  onClose,
}: RevokeSdkKeyDialogProps) {
  return (
    <Dialog open={Boolean(sdkKey)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="border-0">
        <DialogHeader>
          <DialogTitle>Revoke this key?</DialogTitle>
          <DialogDescription>
            The key stops working immediately. Apps using it will lose access to this
            environment&apos;s toggles.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={onClose} type="button" variant="outline">
            Cancel
          </Button>
          <Button disabled={isPending} onClick={onConfirm} variant="destructive">
            {isPending ? "Revoking…" : "Revoke key"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
