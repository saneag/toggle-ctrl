import type { SdkEndpoint, SdkOpenApi } from "../components/docs/docs.types.js";
import { API_URL } from "./api-request.js";

// The docs are public and the SDK API allows any origin, so no cookies are sent.
export async function getSdkOpenApi(): Promise<SdkOpenApi> {
  const response = await fetch(`${API_URL}/sdk/v1/openapi.json`);
  if (!response.ok) throw new Error("Could not load the API description.");
  return response.json() as Promise<SdkOpenApi>;
}

export function listSdkEndpoints(openApi: SdkOpenApi): SdkEndpoint[] {
  return Object.entries(openApi.paths).flatMap(([path, operations]) =>
    Object.entries(operations).map(([method, operation]) => ({
      method: method.toUpperCase(),
      path,
      summary: operation.summary ?? "",
    })),
  );
}

// Relative API URLs (production) are shown with the site's origin so they can be copied.
export function sdkBaseUrl(): string {
  const url = API_URL.startsWith("/") ? `${window.location.origin}${API_URL}` : API_URL;
  return `${url}/sdk/v1`;
}
