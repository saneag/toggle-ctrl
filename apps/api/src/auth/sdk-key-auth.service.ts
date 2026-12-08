import { ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service.js";
import { originAllowed } from "./sdk-key-origin.util.js";
import { hashSecret, isKeyActive, parseSdkKey, secretMatches } from "./sdk-key.util.js";
import type { AuthenticatedSdkKey, SdkKeyAuthOptions } from "./types/sdk-key.types.js";

const lastUsedIntervalMs = 60_000;

// Spec 04 calls this from the public SDK routes. It never logs the key; use the returned keyId.
@Injectable()
export class SdkKeyAuthService {
  constructor(private readonly prisma: PrismaService) {}

  async authenticate(
    options: SdkKeyAuthOptions,
    now: Date = new Date(),
  ): Promise<AuthenticatedSdkKey> {
    const parsed = parseSdkKey(options.key);
    if (!parsed || !options.allowedTypes.includes(parsed.type)) throw invalidKey();
    const row = await this.prisma.sdkKey.findUnique({
      where: { keyId: parsed.keyId },
      include: { environment: { select: { organizationId: true } } },
    });
    if (!row || row.type !== parsed.type || !isKeyActive(row, now)) throw invalidKey();
    const matches =
      row.type === "CLIENT"
        ? row.secret !== null && secretMatches(row.secret, parsed.secret)
        : row.secretHash !== null && secretMatches(row.secretHash, hashSecret(parsed.secret));
    if (!matches) throw invalidKey();

    const authenticated = {
      id: row.id,
      keyId: row.keyId,
      type: row.type,
      environmentId: row.environmentId,
      organizationId: row.environment.organizationId,
    };
    if (
      row.type === "CLIENT" &&
      options.origin &&
      !originAllowed(row.allowedOrigins, options.origin)
    ) {
      throw new OriginNotAllowedException(authenticated);
    }
    await this.recordUse(row.id, row.type === "SERVER" && Boolean(options.origin), now);
    return authenticated;
  }

  private async recordUse(id: string, usedFromBrowser: boolean, now: Date): Promise<void> {
    const cutoff = new Date(now.getTime() - lastUsedIntervalMs);
    await this.prisma.sdkKey.updateMany({
      where: { id, OR: [{ lastUsedAt: null }, { lastUsedAt: { lt: cutoff } }] },
      data: { lastUsedAt: now },
    });
    if (usedFromBrowser) {
      await this.prisma.sdkKey.updateMany({
        where: { id, usedFromBrowserAt: null },
        data: { usedFromBrowserAt: now },
      });
    }
  }
}

export class OriginNotAllowedException extends ForbiddenException {
  constructor(readonly key: AuthenticatedSdkKey) {
    super("This origin is not allowed for this key");
  }
}

function invalidKey(): UnauthorizedException {
  return new UnauthorizedException("A valid SDK key is required");
}
