import { Link } from "react-router-dom";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { CurrentUser } from "../types.js";
import { acceptTerms } from "../utils/accept-terms.js";
import { signOut } from "../utils/sign-out.js";
import type { TermsAcceptanceDialogProps } from "./terms-acceptance-dialog.types.js";
import { Button } from "./ui/button.js";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog.js";

export function needsTermsAcceptance(user: CurrentUser): boolean {
  return user.termsVersion !== user.currentTermsVersion;
}

export function TermsAcceptanceDialog({ user }: TermsAcceptanceDialogProps) {
  const queryClient = useQueryClient();
  const acceptMutation = useMutation({
    mutationFn: acceptTerms,
    onSuccess: (updated) => queryClient.setQueryData(["current-user"], updated),
    onError: (error) => toast.error(error.message),
  });
  const signOutMutation = useMutation({
    mutationFn: signOut,
    onSuccess: () => queryClient.setQueryData(["current-user"], null),
  });

  return (
    <Dialog open={needsTermsAcceptance(user)}>
      <DialogContent
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Review our Terms and Privacy Policy</DialogTitle>
          <DialogDescription>
            To keep using Toggle Ctrl, please accept the{" "}
            <Link className="text-foreground underline" target="_blank" to="/terms">
              Terms
            </Link>{" "}
            and the{" "}
            <Link className="text-foreground underline" target="_blank" to="/privacy">
              Privacy Policy
            </Link>
            .
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            disabled={signOutMutation.isPending}
            onClick={() => signOutMutation.mutate()}
            type="button"
            variant="outline"
          >
            Sign out
          </Button>
          <Button
            disabled={acceptMutation.isPending}
            onClick={() => acceptMutation.mutate()}
            type="button"
          >
            I agree
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
