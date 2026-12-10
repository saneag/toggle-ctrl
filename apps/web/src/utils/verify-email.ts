import type { EmailVerificationResponse } from "../types.js";
import { apiRequest } from "./api-request.js";

export function verifyEmail(token: string): Promise<EmailVerificationResponse> {
  return apiRequest<EmailVerificationResponse>("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}
