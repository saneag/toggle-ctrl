import type { SubscriptionView } from "../types.js";
import { apiRequest } from "./api-request.js";

export function getSubscription(): Promise<SubscriptionView> {
  return apiRequest<SubscriptionView>("/billing/subscription");
}
