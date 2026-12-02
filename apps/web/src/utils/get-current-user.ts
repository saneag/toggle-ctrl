import type { CurrentUser, SessionResponse } from "../types.js";
import { apiRequest } from "./api-request.js";

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const { user } = await apiRequest<SessionResponse>("/auth/session");
  return user;
}
