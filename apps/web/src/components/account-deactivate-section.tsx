import { useState } from "react";

import { useNavigate } from "react-router-dom";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { OctagonAlert } from "lucide-react";

import { deactivateAccount } from "../utils/deactivate-account.js";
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
import type { AccountSettingsProps } from "./workspace.types.js";

export function AccountDeactivateSection({ user }: AccountSettingsProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const deactivateMutation = useMutation({
    mutationFn: deactivateAccount,
    onSuccess: () => {
      queryClient.setQueryData(["current-user"], null);
      navigate("/", { replace: true });
    },
  });

  return (
    <>
      <section
        className="border-destructive/25 bg-card/65 rounded-2xl border p-6 shadow-sm backdrop-blur-sm sm:p-7"
        aria-labelledby="deactivate-heading"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span className="bg-destructive/10 text-destructive mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl">
              <OctagonAlert aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-destructive/80 text-xs font-semibold tracking-[0.12em] uppercase">
                Account access
              </p>
              <h2 className="mt-1 text-lg font-semibold" id="deactivate-heading">
                Deactivate account
              </h2>
              <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
                You’ll be signed out and won’t be able to use this account. Your account information
                and feature-toggle history will be kept. Removing a member from a workspace only
                removes their access to that workspace.
              </p>
            </div>
          </div>
          <Button
            className="w-full sm:w-auto sm:shrink-0"
            onClick={() => {
              setConfirmationEmail("");
              setIsDialogOpen(true);
            }}
            variant="destructive"
          >
            Deactivate my account
          </Button>
        </div>
      </section>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Deactivate your account?</DialogTitle>
            <DialogDescription>
              You’ll be signed out immediately. Your account data and feature-toggle attribution
              will remain stored, and this account will no longer be able to sign in.
            </DialogDescription>
          </DialogHeader>
          <label className="text-sm font-medium" htmlFor="deactivate-confirmation-email">
            Enter {user.email} to confirm
          </label>
          <Input
            autoComplete="email"
            id="deactivate-confirmation-email"
            onChange={(event) => setConfirmationEmail(event.target.value)}
            value={confirmationEmail}
          />
          {deactivateMutation.isError && (
            <p className="text-destructive text-sm" role="alert">
              {deactivateMutation.error.message}
            </p>
          )}
          <DialogFooter>
            <Button onClick={() => setIsDialogOpen(false)} type="button" variant="outline">
              Cancel
            </Button>
            <Button
              disabled={confirmationEmail !== user.email || deactivateMutation.isPending}
              onClick={() => deactivateMutation.mutate()}
              type="button"
              variant="destructive"
            >
              {deactivateMutation.isPending ? "Deactivating…" : "Deactivate account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
