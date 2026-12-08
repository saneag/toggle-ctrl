import { type FormEvent, useState } from "react";

import type { SdkKeyType } from "../types.js";
import type { CreateSdkKeyDialogProps } from "./sdk-key.types.js";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select.js";

function CreateForm({
  environmentName,
  isPending,
  onCreate,
  onOpenChange,
}: CreateSdkKeyDialogProps) {
  const [type, setType] = useState<SdkKeyType>("SERVER");
  const [label, setLabel] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = label.trim();
    onCreate({ type, ...(trimmed ? { label: trimmed } : {}) });
  }

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <DialogHeader>
        <DialogTitle>Create a key for {environmentName}</DialogTitle>
        <DialogDescription>
          Server keys are secret and shown once. Client keys are public and safe in browser and
          mobile apps.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-2 text-sm font-medium">
        <span className="block" id="sdk-key-type-label">
          Key type
        </span>
        <Select onValueChange={(value) => setType(value as SdkKeyType)} value={type}>
          <SelectTrigger aria-labelledby="sdk-key-type-label" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="SERVER">Server key (secret)</SelectItem>
            <SelectItem value="CLIENT">Client key (public)</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <label className="block space-y-2 text-sm font-medium">
        <span className="block">Name (optional)</span>
        <Input
          maxLength={60}
          onChange={(event) => setLabel(event.target.value)}
          placeholder="web app"
          value={label}
        />
      </label>
      <DialogFooter>
        <Button onClick={() => onOpenChange(false)} type="button" variant="outline">
          Cancel
        </Button>
        <Button disabled={isPending} type="submit">
          {isPending ? "Creating…" : "Create key"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CreateSdkKeyDialog(props: CreateSdkKeyDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="border-0">{props.open && <CreateForm {...props} />}</DialogContent>
    </Dialog>
  );
}
