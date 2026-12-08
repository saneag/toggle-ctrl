import { BadRequestException } from "@nestjs/common";

import { randomInt } from "node:crypto";

import { generateSdkKey, sdkKeyRecord } from "./sdk-key.util.js";
import type { EnvironmentSummary } from "./types/environment.types.js";
import type { MemberRole } from "./types/member-directory.js";

const base62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
export const environmentNameMaxLength = 40;

export function generatePublicId(): string {
  return Array.from({ length: 12 }, () => base62[randomInt(base62.length)]).join("");
}

export function readEnvironmentName(value: unknown): string {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name || name.length > environmentNameMaxLength) {
    throw new BadRequestException("Environment name must be 1 to 40 characters");
  }
  return name;
}

export function readProtectedFlag(value: unknown): boolean {
  if (typeof value !== "boolean") {
    throw new BadRequestException("Protected must be true or false");
  }
  return value;
}

export function canChangeEnvironmentState(
  role: MemberRole,
  environment: Pick<EnvironmentSummary, "isProtected">,
): boolean {
  if (role === "ADMIN") return true;
  return role === "MANAGER" && !environment.isProtected;
}

export function canDeleteToggle(
  role: MemberRole,
  protectedStates: { enabled: boolean }[],
): boolean {
  if (role === "ADMIN") return true;
  return role === "MANAGER" && protectedStates.every((state) => !state.enabled);
}

export function pickDefaultEnvironment<T extends Pick<EnvironmentSummary, "name" | "position">>(
  environments: T[],
): T {
  const sorted = [...environments].sort((a, b) => a.position - b.position);
  return sorted.find((item) => item.name.toLowerCase() === "production") ?? sorted.at(-1)!;
}

export function defaultEnvironmentData(createdById: string) {
  const clientKey = () => ({
    create: sdkKeyRecord(generateSdkKey("CLIENT"), createdById),
  });
  return [
    {
      publicId: generatePublicId(),
      name: "Development",
      position: 0,
      isProtected: false,
      sdkKeys: clientKey(),
    },
    {
      publicId: generatePublicId(),
      name: "Production",
      position: 1,
      isProtected: true,
      sdkKeys: clientKey(),
    },
  ];
}
