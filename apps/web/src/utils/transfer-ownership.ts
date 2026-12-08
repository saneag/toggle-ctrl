import type { TransferOwnershipVariables } from "../types.js";
import { apiRequest } from "./api-request.js";
import { getCsrfToken } from "./get-csrf-token.js";

export async function transferOwnership({ organizationId, userId }: TransferOwnershipVariables) {
  const csrfToken = await getCsrfToken();
  return apiRequest<{ id: string; ownerId: string }>(
    `/organizations/${organizationId}/transfer-ownership`,
    {
      method: "POST",
      headers: { "X-CSRF-Token": csrfToken },
      body: JSON.stringify({ userId }),
    },
  );
}
