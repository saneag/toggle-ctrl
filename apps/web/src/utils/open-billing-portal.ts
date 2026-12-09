import type { BillingUrlResponse } from "../types.js";
import { apiRequest } from "./api-request.js";
import { getCsrfToken } from "./get-csrf-token.js";

export async function openBillingPortal() {
  const csrfToken = await getCsrfToken();
  return apiRequest<BillingUrlResponse>("/billing/portal", {
    method: "POST",
    headers: { "X-CSRF-Token": csrfToken },
  });
}
