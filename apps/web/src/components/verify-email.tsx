import { useEffect, useRef } from "react";

import { Link } from "react-router-dom";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";

import { verifyEmail } from "../utils/verify-email.js";
import { Button } from "./ui/button.js";
import type { VerifyEmailProps } from "./verify-email.types.js";

const invalidLinkMessage = "Verification link is invalid or expired";

export function VerifyEmail({ token }: VerifyEmailProps) {
  const queryClient = useQueryClient();
  const hasRequested = useRef(false);
  const { mutate, isSuccess, isError, error } = useMutation({
    mutationFn: verifyEmail,
    onSuccess: () => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["current-user"] }),
        queryClient.invalidateQueries({ queryKey: ["invitations"] }),
      ]);
    },
  });

  // The ref keeps StrictMode's second effect run from spending the token twice.
  useEffect(() => {
    if (!token || hasRequested.current) return;
    hasRequested.current = true;
    mutate(token);
  }, [token, mutate]);

  if (!token || isError) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <CircleAlert aria-hidden="true" className="text-destructive size-10" />
        <h2 className="text-xl font-semibold">We could not verify your email</h2>
        <p className="text-muted-foreground text-sm" role="alert">
          {error?.message ?? invalidLinkMessage}
        </p>
        <Button asChild variant="outline">
          <Link to="/">Go to Toggle Ctrl</Link>
        </Button>
      </div>
    );
  }

  if (isSuccess) {
    return (
      <div className="flex flex-col items-center gap-4 text-center" role="status">
        <CircleCheck aria-hidden="true" className="text-primary size-10" />
        <h2 className="text-xl font-semibold">Your email address is verified.</h2>
        <p className="text-muted-foreground text-sm">
          You can now join the workspaces you are invited to.
        </p>
        <Button asChild>
          <Link to="/">Go to Toggle Ctrl</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 text-center" role="status">
      <LoaderCircle aria-hidden="true" className="text-primary size-10 animate-spin" />
      <p className="text-muted-foreground text-sm">Verifying your email address…</p>
    </div>
  );
}
