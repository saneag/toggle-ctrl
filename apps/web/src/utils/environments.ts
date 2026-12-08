import type { Environment, EnvironmentInput } from "../types.js";
import { apiRequest } from "./api-request.js";
import { getCsrfToken } from "./get-csrf-token.js";

const environmentPath = (organizationId: string) => `/organizations/${organizationId}/environments`;

export function getEnvironments(organizationId: string): Promise<Environment[]> {
  return apiRequest(environmentPath(organizationId));
}

async function send<T>(path: string, method: string, body: unknown): Promise<T> {
  const csrfToken = await getCsrfToken();
  return apiRequest(path, {
    method,
    headers: { "X-CSRF-Token": csrfToken },
    body: JSON.stringify(body),
  });
}

export function createEnvironment(
  organizationId: string,
  input: EnvironmentInput,
): Promise<Environment> {
  return send(environmentPath(organizationId), "POST", input);
}

export function updateEnvironment(
  organizationId: string,
  environmentId: string,
  input: EnvironmentInput,
): Promise<Environment> {
  return send(`${environmentPath(organizationId)}/${environmentId}`, "PATCH", input);
}

export function reorderEnvironments(organizationId: string, ids: string[]): Promise<Environment[]> {
  return send(`${environmentPath(organizationId)}/order`, "PUT", { ids });
}

export function deleteEnvironment(
  organizationId: string,
  environmentId: string,
  name: string,
): Promise<{ id: string }> {
  return send(`${environmentPath(organizationId)}/${environmentId}`, "DELETE", { name });
}
