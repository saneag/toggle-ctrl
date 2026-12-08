import { BadRequestException } from "@nestjs/common";

export const maxAllowedOrigins = 20;

const originPattern = /^https?:\/\/[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/;
const wildcardPattern = /^https?:\/\/\*\.[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/;

export function readAllowedOrigins(value: unknown): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new BadRequestException("Allowed origins must be a list");
  }
  const origins = new Set<string>();
  for (const item of value) {
    const origin = typeof item === "string" ? item.trim().toLowerCase() : "";
    if (!originPattern.test(origin) && !wildcardPattern.test(origin)) {
      throw new BadRequestException(
        "Each origin must look like https://app.example.com or https://*.example.com",
      );
    }
    origins.add(origin);
  }
  if (origins.size > maxAllowedOrigins) {
    throw new BadRequestException(`Add at most ${maxAllowedOrigins} allowed origins`);
  }
  return [...origins];
}

// An empty list allows every origin. Callers skip this check when there is no Origin header.
export function originAllowed(allowedOrigins: string[], origin: string): boolean {
  if (!allowedOrigins.length) return true;
  const value = origin.toLowerCase();
  if (!originPattern.test(value)) return false;
  return allowedOrigins.some((entry) => {
    const star = entry.indexOf("*");
    if (star === -1) return entry === value;
    const prefix = entry.slice(0, star);
    const suffix = entry.slice(star + 1);
    return (
      value.startsWith(prefix) &&
      value.endsWith(suffix) &&
      value.length > prefix.length + suffix.length
    );
  });
}
