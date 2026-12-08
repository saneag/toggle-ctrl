import type {
  DeletedFeatureToggle,
  FeatureToggle,
  FeatureToggleAuditEvent,
  FeatureToggleEnvironmentInput,
  FeatureToggleFilters,
  FeatureToggleInput,
  FeatureTogglePage,
} from "../types.js";
import type { EvaluationRequest, EvaluationResult } from "../types.js";
import { apiRequest } from "./api-request.js";
import { getCsrfToken } from "./get-csrf-token.js";

const togglePath = (organizationId: string) => `/organizations/${organizationId}/feature-toggles`;

export function getFeatureToggles(
  organizationId: string,
  page: number,
  environmentId?: string,
  filters?: FeatureToggleFilters,
): Promise<FeatureTogglePage> {
  const params = new URLSearchParams({ page: String(page) });
  if (environmentId) params.set("environmentId", environmentId);
  if (filters?.search) params.set("search", filters.search);
  if (filters?.state) params.set("state", filters.state);
  if (filters?.targeted) params.set("targeted", "true");
  return apiRequest(`${togglePath(organizationId)}?${params}`);
}

export function getDeletedFeatureToggles(organizationId: string): Promise<DeletedFeatureToggle[]> {
  return apiRequest(`${togglePath(organizationId)}/deleted`);
}

export function getFeatureToggleHistory(
  organizationId: string,
  toggleId: string,
): Promise<FeatureToggleAuditEvent[]> {
  return apiRequest(`${togglePath(organizationId)}/${toggleId}/history`);
}

export async function createFeatureToggle(
  organizationId: string,
  input: FeatureToggleInput,
): Promise<FeatureToggle> {
  const csrfToken = await getCsrfToken();
  return apiRequest(togglePath(organizationId), {
    method: "POST",
    headers: { "X-CSRF-Token": csrfToken },
    body: JSON.stringify(input),
  });
}

export async function updateFeatureToggle(
  organizationId: string,
  toggleId: string,
  input: FeatureToggleInput,
): Promise<FeatureToggle> {
  const csrfToken = await getCsrfToken();
  return apiRequest(`${togglePath(organizationId)}/${toggleId}`, {
    method: "PATCH",
    headers: { "X-CSRF-Token": csrfToken },
    body: JSON.stringify(input),
  });
}

export async function updateFeatureToggleEnvironment(
  organizationId: string,
  toggleId: string,
  environmentId: string,
  input: FeatureToggleEnvironmentInput,
): Promise<FeatureToggle> {
  const csrfToken = await getCsrfToken();
  return apiRequest(`${togglePath(organizationId)}/${toggleId}/environments/${environmentId}`, {
    method: "PATCH",
    headers: { "X-CSRF-Token": csrfToken },
    body: JSON.stringify(input),
  });
}

export async function deleteFeatureToggle(organizationId: string, toggleId: string): Promise<void> {
  const csrfToken = await getCsrfToken();
  await apiRequest(`${togglePath(organizationId)}/${toggleId}`, {
    method: "DELETE",
    headers: { "X-CSRF-Token": csrfToken },
  });
}

export async function restoreFeatureToggle(
  organizationId: string,
  toggleId: string,
): Promise<FeatureToggle> {
  const csrfToken = await getCsrfToken();
  return apiRequest(`${togglePath(organizationId)}/${toggleId}/restore`, {
    method: "POST",
    headers: { "X-CSRF-Token": csrfToken },
  });
}

export async function evaluateFeatureToggleDraft(
  organizationId: string,
  toggleId: string,
  request: EvaluationRequest,
): Promise<EvaluationResult> {
  const csrfToken = await getCsrfToken();
  return apiRequest(`${togglePath(organizationId)}/${toggleId}/evaluate`, {
    method: "POST",
    headers: { "X-CSRF-Token": csrfToken },
    body: JSON.stringify(request),
  });
}
