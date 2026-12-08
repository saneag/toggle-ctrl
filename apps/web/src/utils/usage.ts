import type { UsageReport } from "../types.js";
import { apiRequest } from "./api-request.js";

export function getUsage(organizationId: string, from: string, to: string): Promise<UsageReport> {
  return apiRequest(`/organizations/${organizationId}/usage?from=${from}&to=${to}`);
}

// The last 30 days including today, as UTC dates (the API stores usage per UTC day).
export function lastThirtyDays(now = new Date()): { from: string; to: string; days: string[] } {
  const days: string[] = [];
  for (let offset = 29; offset >= 0; offset -= 1) {
    days.push(new Date(now.getTime() - offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
  }
  return { from: days[0], to: days[29], days };
}
