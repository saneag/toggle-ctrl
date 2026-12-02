import { type FormEvent, useState } from "react";

import { useMutation } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";

import { changePassword } from "../utils/change-password.js";
import { PasswordInput } from "./password-input.js";
import { Button } from "./ui/button.js";

export function AccountPasswordCard() {
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const passwordMutation = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setIsChangingPassword(false);
      toast.success("Password changed. Other sessions were signed out.");
    },
    onError: (error) => toast.error(error.message),
  });

  function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error("Fill in all password fields to change your password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("The new passwords do not match.");
      return;
    }
    passwordMutation.mutate({ currentPassword, newPassword });
  }

  return (
    <section
      className="border-border bg-card/75 rounded-2xl border p-6 shadow-sm backdrop-blur-sm sm:p-7"
      aria-labelledby="password-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="bg-secondary text-primary grid size-10 place-items-center rounded-xl">
            <KeyRound aria-hidden="true" className="size-5" />
          </span>
          <div>
            <p className="text-muted-foreground text-xs font-semibold tracking-[0.12em] uppercase">
              Security
            </p>
            <h2 className="mt-1 text-lg font-semibold" id="password-heading">
              Change password
            </h2>
          </div>
        </div>
        {!isChangingPassword && (
          <Button onClick={() => setIsChangingPassword(true)} size="sm" variant="outline">
            Change password
          </Button>
        )}
      </div>
      {isChangingPassword && (
        <form className="mt-5 grid gap-4 sm:grid-cols-3" onSubmit={savePassword}>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Current password
            <PasswordInput
              autoComplete="current-password"
              onChange={(event) => setCurrentPassword(event.target.value)}
              value={currentPassword}
            />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            New password
            <PasswordInput
              autoComplete="new-password"
              onChange={(event) => setNewPassword(event.target.value)}
              value={newPassword}
            />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Confirm new password
            <PasswordInput
              autoComplete="new-password"
              onChange={(event) => setConfirmPassword(event.target.value)}
              value={confirmPassword}
            />
          </label>
          <div className="flex justify-end gap-2 sm:col-span-3">
            <Button
              onClick={() => {
                setCurrentPassword("");
                setNewPassword("");
                setConfirmPassword("");
                setIsChangingPassword(false);
              }}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
            <Button
              disabled={
                !currentPassword || !newPassword || !confirmPassword || passwordMutation.isPending
              }
            >
              {passwordMutation.isPending ? "Updating…" : "Update password"}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
