import { apiRequest } from "./api-request.js";
import { getCsrfToken } from "./get-csrf-token.js";

export async function exportData(): Promise<unknown> {
  const csrfToken = await getCsrfToken();
  return apiRequest<unknown>("/auth/export", {
    method: "POST",
    headers: { "X-CSRF-Token": csrfToken },
  });
}

export function downloadJson(data: unknown, fileName: string): void {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
