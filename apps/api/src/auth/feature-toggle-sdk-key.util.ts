// Deprecated: only the legacy public routes use this. Spec 04 removes it with FeatureToggleSdkKey.
import { UnauthorizedException } from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service.js";
import { secretMatches } from "./sdk-key.util.js";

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
  if (!storedKey || !secretMatches(storedKey.key, sdkKey)) {
    throw new UnauthorizedException("A valid workspace SDK key is required");
  }
}
