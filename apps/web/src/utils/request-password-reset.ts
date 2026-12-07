import { apiRequest } from "./api-request.js";

export async function requestPasswordReset(email: string): Promise<void> {
  await apiRequest<{ success: true }>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}
