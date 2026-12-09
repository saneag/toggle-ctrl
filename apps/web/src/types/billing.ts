export type BillingInterval = "month" | "year";

export type SubscriptionStatus = "ACTIVE" | "TRIALING" | "PAST_DUE" | "CANCELED" | "EXPIRED";

export type SubscriptionView = {
  enabled: boolean;
  plan: "FREE" | "PRO";
  planSource: "DEFAULT" | "MANUAL" | "SUBSCRIPTION";
  status: SubscriptionStatus | null;
  interval: "MONTH" | "YEAR" | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
};

export type BillingUrlResponse = { url: string };
