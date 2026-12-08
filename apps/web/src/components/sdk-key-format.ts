import type { SdkKey } from "../types.js";
import { featureToggleDateFormatter } from "./feature-toggle-format.js";

export function formatKeyDate(value: string | null, empty: string): string {
  return value ? featureToggleDateFormatter.format(new Date(value)) : empty;
}

export function keyTitle(sdkKey: SdkKey): string {
  return sdkKey.label ?? (sdkKey.type === "CLIENT" ? "Client key" : "Server key");
}
