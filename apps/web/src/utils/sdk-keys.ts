import type { CreatedSdkKey, RotatedSdkKey, SdkKey, SdkKeyInput } from "../types.js";
import { apiRequest } from "./api-request.js";
import { getCsrfToken } from "./get-csrf-token.js";

const keysPath = (organizationId: string, environmentId: string) =>
  `/organizations/${organizationId}/environments/${environmentId}/keys`;

async function send<T>(path: string, method: string, body?: unknown): Promise<T> {
  const csrfToken = await getCsrfToken();
  return apiRequest(path, {
    method,
    headers: { "X-CSRF-Token": csrfToken },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function getSdkKeys(organizationId: string, environmentId: string): Promise<SdkKey[]> {
  return apiRequest(keysPath(organizationId, environmentId));
}

export function createSdkKey(
  organizationId: string,
  environmentId: string,
  input: SdkKeyInput,
): Promise<CreatedSdkKey> {
  return send(keysPath(organizationId, environmentId), "POST", input);
}

export function updateSdkKey(
  organizationId: string,
  environmentId: string,
  id: string,
  input: SdkKeyInput,
): Promise<SdkKey> {
  return send(`${keysPath(organizationId, environmentId)}/${id}`, "PATCH", input);
}

export function rotateSdkKey(
  organizationId: string,
  environmentId: string,
  id: string,
  immediately: boolean,
): Promise<RotatedSdkKey> {
  return send(`${keysPath(organizationId, environmentId)}/${id}/rotate`, "POST", { immediately });
}

export function revokeSdkKey(
  organizationId: string,
  environmentId: string,
  id: string,
): Promise<{ id: string }> {
  return send(`${keysPath(organizationId, environmentId)}/${id}`, "DELETE");
}
