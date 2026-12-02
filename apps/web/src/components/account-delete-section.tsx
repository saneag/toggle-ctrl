import { useState } from "react";

import { useNavigate } from "react-router-dom";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";

import { deleteAccount } from "../utils/delete-account.js";
import { PasswordInput } from "./password-input.js";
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

export function AccountDeleteSection({ user }: AccountSettingsProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const [password, setPassword] = useState("");
  const deleteMutation = useMutation({
    mutationFn: deleteAccount,
    onSuccess: () => {
      queryClient.setQueryData(["current-user"], null);
      navigate("/", { replace: true });
    },
  });

  return (
    <>
      <section
        className="border-destructive/25 bg-card/65 rounded-2xl border p-6 shadow-sm backdrop-blur-sm sm:p-7"
        aria-labelledby="delete-account-heading"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span className="bg-destructive/10 text-destructive mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl">
              <Trash2 aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-destructive/80 text-xs font-semibold tracking-[0.12em] uppercase">
                Permanent action
              </p>
              <h2 className="mt-1 text-lg font-semibold" id="delete-account-heading">
                Delete account
              </h2>
              <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
                Removes your sign-in details, profile information, invitations, and workspace
                access. Feature-toggle history remains attributed to an anonymized account.
                Workspaces need another admin before deletion.
              </p>
            </div>
          </div>
          <Button
            className="w-full sm:w-auto sm:shrink-0"
            onClick={() => {
              setConfirmationEmail("");
              setPassword("");
              deleteMutation.reset();
              setIsDialogOpen(true);
            }}
            variant="destructive"
          >
            Delete my account
          </Button>
        </div>
      </section>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete your account permanently?</DialogTitle>
            <DialogDescription>
              Your profile and sign-in credentials will be erased, and you’ll be removed from all
              workspaces. Feature-toggle ownership and audit history will remain with an anonymized
              user record. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <label className="text-sm font-medium" htmlFor="delete-confirmation-email">
            Enter {user.email} to confirm
          </label>
          <Input
            autoComplete="email"
            id="delete-confirmation-email"
            onChange={(event) => setConfirmationEmail(event.target.value)}
            value={confirmationEmail}
          />
          <label className="text-sm font-medium" htmlFor="delete-confirmation-password">
            Current password
          </label>
          <PasswordInput
            autoComplete="current-password"
            id="delete-confirmation-password"
            onChange={(event) => setPassword(event.target.value)}
            value={password}
          />
          {deleteMutation.isError && (
            <p className="text-destructive text-sm" role="alert">
              {deleteMutation.error.message}
            </p>
          )}
          <DialogFooter>
            <Button onClick={() => setIsDialogOpen(false)} type="button" variant="outline">
              Cancel
            </Button>
            <Button
              disabled={confirmationEmail !== user.email || !password || deleteMutation.isPending}
              onClick={() =>
                deleteMutation.mutate({ email: confirmationEmail, currentPassword: password })
              }
              type="button"
              variant="destructive"
            >
              {deleteMutation.isPending ? "Deleting…" : "Delete account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
