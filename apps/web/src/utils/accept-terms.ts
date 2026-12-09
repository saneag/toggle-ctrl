import type { CurrentUser } from "../types.js";
import { apiRequest } from "./api-request.js";
import { getCsrfToken } from "./get-csrf-token.js";

export async function acceptTerms(): Promise<CurrentUser> {
  const csrfToken = await getCsrfToken();
  return apiRequest<CurrentUser>("/auth/accept-terms", {
    method: "POST",
    headers: { "X-CSRF-Token": csrfToken },
  });
}
