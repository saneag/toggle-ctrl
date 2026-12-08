import { useState } from "react";

import type { EnvironmentDeleteDialogProps } from "./environment.types.js";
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

function DeleteForm({ environment, isPending, onConfirm, onClose }: EnvironmentDeleteDialogProps) {
  const [name, setName] = useState("");
  if (!environment) return null;
  return (
    <>
      <DialogHeader>
        <DialogTitle>Delete {environment.name}?</DialogTitle>
        <DialogDescription>
          This removes the toggle state and targeting in this environment. Apps using this
          environment&apos;s keys will fall back to their defaults.
        </DialogDescription>
      </DialogHeader>
      <label className="block space-y-2 text-sm font-medium">
        <span className="block">Type {environment.name} to confirm</span>
        <Input onChange={(event) => setName(event.target.value)} value={name} />
      </label>
      <DialogFooter>
        <Button onClick={onClose} type="button" variant="outline">
          Cancel
        </Button>
        <Button
          disabled={name !== environment.name || isPending}
          onClick={() => onConfirm(environment, name)}
          type="button"
          variant="destructive"
        >
          {isPending ? "Deleting…" : "Delete environment"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function EnvironmentDeleteDialog(props: EnvironmentDeleteDialogProps) {
  return (
    <Dialog open={Boolean(props.environment)} onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent className="border-0">
        <DeleteForm key={props.environment?.id} {...props} />
      </DialogContent>
    </Dialog>
  );
}
