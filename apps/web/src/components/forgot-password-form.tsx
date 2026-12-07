import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";

import { useMutation } from "@tanstack/react-query";
import { ArrowUpRight, LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import type { ForgotPasswordFormValues } from "../types.js";
import { requestPasswordReset } from "../utils/request-password-reset.js";
import { validateEmail } from "../utils/validate-email.js";
import { Button } from "./ui/button.js";
import { Input } from "./ui/input.js";

export function ForgotPasswordForm() {
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({ mode: "onChange" });
  const mutation = useMutation({
    mutationFn: (email: string) => requestPasswordReset(email),
    onError: (error) => toast.error(error.message),
  });

  const submit = handleSubmit(({ email }) => mutation.mutate(email.trim()));

  if (mutation.isSuccess)
    return (
      <div className="space-y-5" role="status">
        <h2 className="text-foreground text-xl font-semibold tracking-tight">Check your email</h2>
        <p className="text-muted-foreground text-sm">
          If an account exists for {getValues("email").trim()}, we sent a link to reset your
          password. It expires in 1 hour.
        </p>
        <Link className="text-primary text-sm font-medium hover:underline" to="/">
          Back to sign in
        </Link>
      </div>
    );

  return (
    <form className="space-y-5" noValidate onSubmit={submit}>
      <div className="mb-6 space-y-1">
        <h2 className="text-foreground text-xl font-semibold tracking-tight">Forgot password?</h2>
        <p className="text-muted-foreground text-sm">
          Enter your email and we’ll send you a link to choose a new password.
        </p>
      </div>
      <div className="space-y-2">
        <label className="text-foreground flex flex-col gap-2 text-sm font-medium">
          Email address
          <Input
            className="h-11 bg-[#f4f4f5] px-3 text-sm"
            type="email"
            placeholder="you@company.com"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "forgot-email-error" : undefined}
            {...register("email", { validate: validateEmail })}
          />
        </label>
        {errors.email && (
          <p className="text-destructive text-xs" id="forgot-email-error">
            {errors.email.message}
          </p>
        )}
      </div>
      <div className="flex items-center justify-between gap-3">
        <Link className="text-primary text-sm font-medium hover:underline" to="/">
          Back to sign in
        </Link>
        <Button className="h-11 gap-2 px-4 text-sm" disabled={mutation.isPending}>
          {mutation.isPending ? "Sending…" : "Send reset link"}
          {mutation.isPending ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <ArrowUpRight aria-hidden="true" className="size-4" />
          )}
        </Button>
      </div>
    </form>
  );
}
