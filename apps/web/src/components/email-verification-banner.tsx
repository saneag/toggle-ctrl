import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Mail } from "lucide-react";
import { toast } from "sonner";

import { ApiRequestError } from "../utils/api-request.js";
import { resendVerificationEmail } from "../utils/resend-verification-email.js";
import { showApiError } from "../utils/show-api-error.js";
import { Button } from "./ui/button.js";
import type { EmailVerificationBannerProps } from "./verify-email.types.js";

export function EmailVerificationBanner({ user }: EmailVerificationBannerProps) {
  const queryClient = useQueryClient();
  const resendMutation = useMutation({
    mutationFn: resendVerificationEmail,
    onSuccess: () => toast.success("Email sent."),
    onError: (error) => {
      showApiError(error);
      // A 400 means the address was verified elsewhere, so refresh the user to hide the banner.
      if (error instanceof ApiRequestError && error.status === 400) {
        void queryClient.invalidateQueries({ queryKey: ["current-user"] });
      }
    },
  });

  if (user.emailVerified !== false) return null;

  return (
    <div
      className="border-border bg-card mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border p-4 text-sm"
      role="status"
    >
      <p className="flex items-start gap-2">
        <Mail aria-hidden="true" className="text-primary mt-0.5 size-4 shrink-0" />
        <span>
          Verify your email address to join workspaces you are invited to. We sent a link to{" "}
          <span className="font-medium">{user.email}</span>.
        </span>
      </p>
      <Button
        disabled={resendMutation.isPending}
        onClick={() => resendMutation.mutate()}
        size="sm"
        type="button"
        variant="outline"
      >
        Resend email
      </Button>
    </div>
  );
}
