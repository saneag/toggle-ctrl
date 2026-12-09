import type { BillingInterval, SubscriptionStatus } from "../../generated/prisma/enums.js";

export type BillingEventType =
  | "subscription.created"
  | "subscription.updated"
  | "subscription.canceled"
  | "payment.failed"
  | "payment.succeeded";

export type NormalizedBillingEvent = {
  id: string;
  type: BillingEventType;
  customerId: string;
  subscriptionId: string;
  userId: string;
  status: SubscriptionStatus;
  interval: BillingInterval;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
};

export type CheckoutInput = {
  userId: string;
  email: string;
  interval: BillingInterval;
  successUrl: string;
  cancelUrl: string;
};

export type PortalInput = {
  customerId: string;
  returnUrl: string;
};

export type BillingProvider = {
  readonly name: string;
  createCheckout(input: CheckoutInput): Promise<{ url: string }>;
  createPortalSession(input: PortalInput): Promise<{ url: string }>;
  // Must verify the provider's signature and throw when it is invalid.
  parseWebhook(rawBody: Buffer, headers: Record<string, string>): Promise<NormalizedBillingEvent>;
};

export type PlanSubscription = {
  status: SubscriptionStatus;
  currentPeriodEnd: Date;
};

export type SubscriptionView = {
  enabled: boolean;
  plan: "FREE" | "PRO";
  planSource: "DEFAULT" | "MANUAL" | "SUBSCRIPTION";
  status: SubscriptionStatus | null;
  interval: BillingInterval | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
};
