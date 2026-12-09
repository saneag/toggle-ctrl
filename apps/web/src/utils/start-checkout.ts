import type { BillingInterval, BillingUrlResponse } from "../types.js";
import { apiRequest } from "./api-request.js";
import { getCsrfToken } from "./get-csrf-token.js";

export async function startCheckout(interval: BillingInterval) {
  const csrfToken = await getCsrfToken();
  return apiRequest<BillingUrlResponse>("/billing/checkout", {
    method: "POST",
    headers: { "X-CSRF-Token": csrfToken },
    body: JSON.stringify({ interval }),
  });
}
