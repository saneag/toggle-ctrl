import { UnauthorizedException } from "@nestjs/common";

import { randomBytes, timingSafeEqual } from "node:crypto";

import { PrismaService } from "../prisma/prisma.service.js";
import { isUniqueConstraintError } from "./feature-toggle.util.js";

export function generateSdkKey(): string {
  return `tc_live_${randomBytes(32).toString("base64url")}`;
}

export async function ensureSdkKey(prisma: PrismaService, organizationId: string) {
  const existing = await prisma.featureToggleSdkKey.findUnique({
    where: { organizationId },
  });
  if (existing) return existing;
  const key = generateSdkKey();
  try {
    return await prisma.featureToggleSdkKey.create({ data: { organizationId, key } });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return prisma.featureToggleSdkKey.findUniqueOrThrow({ where: { organizationId } });
    }
    throw error;
  }
}

export async function assertSdkKey(
  prisma: PrismaService,
  organizationId: string,
  sdkKey?: string,
): Promise<void> {
  if (!sdkKey) throw new UnauthorizedException("A valid workspace SDK key is required");
  const storedKey = await prisma.featureToggleSdkKey.findUnique({
    where: { organizationId },
    select: { key: true },
  });
  if (!storedKey || !keysMatch(storedKey.key, sdkKey)) {
    throw new UnauthorizedException("A valid workspace SDK key is required");
  }
}

function keysMatch(stored: string, provided: string): boolean {
  const expected = Buffer.from(stored);
  const actual = Buffer.from(provided);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
