import type { PlanReport } from "../types.js";
import { apiRequest } from "./api-request.js";

export function getPlanReport(): Promise<PlanReport> {
  return apiRequest<PlanReport>("/plan");
}
