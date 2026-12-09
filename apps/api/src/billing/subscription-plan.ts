import type { Plan } from "../generated/prisma/enums.js";
import type { PlanSubscription } from "./types/billing.types.js";

export const PAST_DUE_GRACE_MS = 7 * 24 * 60 * 60 * 1000;

export function planForSubscription(subscription: PlanSubscription | null, now: Date): Plan {
  if (!subscription) return "FREE";
  const periodEnd = subscription.currentPeriodEnd.getTime();
  switch (subscription.status) {
    case "ACTIVE":
    case "TRIALING":
      return "PRO";
    case "PAST_DUE":
      return now.getTime() <= periodEnd + PAST_DUE_GRACE_MS ? "PRO" : "FREE";
    case "CANCELED":
      return now.getTime() < periodEnd ? "PRO" : "FREE";
    default:
      return "FREE";
  }
}
