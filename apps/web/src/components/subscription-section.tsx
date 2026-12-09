import { useSearchParams } from "react-router-dom";

import { useMutation } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";

import { useSubscription } from "../hooks/use-subscription.js";
import type { SubscriptionStatus } from "../types.js";
import { openBillingPortal } from "../utils/open-billing-portal.js";
import { showApiError } from "../utils/show-api-error.js";
import { startCheckout } from "../utils/start-checkout.js";
import { Button } from "./ui/button.js";

const graceDays = 7;
const statusLabels: Record<SubscriptionStatus, string> = {
  ACTIVE: "Active",
  TRIALING: "Trial",
  PAST_DUE: "Payment failed",
  CANCELED: "Canceled",
  EXPIRED: "Expired",
};

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", { dateStyle: "long" });
}

function addGraceDays(value: string) {
  return new Date(new Date(value).getTime() + graceDays * 24 * 60 * 60 * 1000).toISOString();
}

export function SubscriptionSection() {
  const [searchParams] = useSearchParams();
  const subscriptionQuery = useSubscription(searchParams.get("checkout") === "success");
  const subscription = subscriptionQuery.data;
  const checkout = useMutation({
    mutationFn: startCheckout,
    onSuccess: ({ url }) => window.location.assign(url),
    onError: showApiError,
  });
  const portal = useMutation({
    mutationFn: openBillingPortal,
    onSuccess: ({ url }) => window.location.assign(url),
    onError: showApiError,
  });

  if (subscriptionQuery.isError) {
    return (
      <p className="text-destructive text-sm" role="alert">
        {subscriptionQuery.error.message}
      </p>
    );
  }
  if (!subscription || subscription.planSource === "MANUAL") return null;

  if (subscription.plan === "FREE") {
    return (
      <section className="border-border bg-card/75 rounded-2xl border p-6">
        <h2 className="text-lg font-semibold">Upgrade to Pro</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Unlimited workspaces, environments, and members, with no monthly request quota.
        </p>
        {searchParams.get("checkout") === "success" && (
          <p className="mt-3 text-sm" role="status">
            Thanks! We are waiting for the payment confirmation. This can take a few seconds.
          </p>
        )}
        {subscription.enabled ? (
          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              disabled={checkout.isPending}
              onClick={() => checkout.mutate("month")}
              type="button"
            >
              Upgrade monthly ($10)
            </Button>
            <Button
              disabled={checkout.isPending}
              onClick={() => checkout.mutate("year")}
              type="button"
              variant="outline"
            >
              Upgrade yearly ($96, two months free)
            </Button>
          </div>
        ) : (
          <p className="text-muted-foreground mt-4 text-sm">Billing is not available yet.</p>
        )}
      </section>
    );
  }

  if (!subscription.status || !subscription.currentPeriodEnd) return null;
  const ending = subscription.cancelAtPeriodEnd || subscription.status === "CANCELED";
  return (
    <section className="border-border bg-card/75 rounded-2xl border p-6">
      <h2 className="text-lg font-semibold">Subscription</h2>
      {subscription.status === "PAST_DUE" && (
        <p
          className="border-destructive/40 bg-destructive/10 text-destructive mt-3 flex items-start gap-2 rounded-lg border p-3 text-sm"
          role="alert"
        >
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Your payment failed. Update your card by{" "}
          {formatDate(addGraceDays(subscription.currentPeriodEnd))} to keep Pro.
        </p>
      )}
      <dl className="divide-border mt-4 divide-y text-sm">
        <div className="flex justify-between gap-4 py-2">
          <dt className="text-muted-foreground">Status</dt>
          <dd className="font-medium">{statusLabels[subscription.status]}</dd>
        </div>
        <div className="flex justify-between gap-4 py-2">
          <dt className="text-muted-foreground">Billing</dt>
          <dd className="font-medium">{subscription.interval === "YEAR" ? "Yearly" : "Monthly"}</dd>
        </div>
        <div className="flex justify-between gap-4 py-2">
          <dt className="text-muted-foreground">{ending ? "Pro ends on" : "Renews on"}</dt>
          <dd className="font-medium">{formatDate(subscription.currentPeriodEnd)}</dd>
        </div>
      </dl>
      <Button
        className="mt-4"
        disabled={portal.isPending}
        onClick={() => portal.mutate()}
        type="button"
        variant="outline"
      >
        Manage subscription
      </Button>
    </section>
  );
}
