import type { EmailVerificationResponse } from "../types.js";
import { apiRequest } from "./api-request.js";
import { getCsrfToken } from "./get-csrf-token.js";

export async function resendVerificationEmail(): Promise<EmailVerificationResponse> {
  const csrfToken = await getCsrfToken();
  return apiRequest<EmailVerificationResponse>("/auth/verify-email/resend", {
    method: "POST",
    headers: { "X-CSRF-Token": csrfToken },
  });
}
