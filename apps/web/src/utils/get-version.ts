import type { VersionInfo } from "../components/version-page.types.js";
import { apiRequest } from "./api-request.js";

export function getVersion(): Promise<VersionInfo> {
  return apiRequest<VersionInfo>("/version");
}
