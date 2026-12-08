import type { Prisma } from "../generated/prisma/client.js";
import type { SdkKeyKind } from "./types/sdk-key.types.js";

export type SdkKeyAuditAction = "CREATE" | "ROTATE" | "REVOKE";

export async function recordSdkKeyEvent(
  tx: Prisma.TransactionClient,
  event: {
    organizationId: string;
    environmentId: string;
    keyId: string;
    type: SdkKeyKind;
    action: SdkKeyAuditAction;
    actorId: string;
  },
): Promise<void> {
  await tx.sdkKeyAuditEvent.create({ data: event });
}

export async function revokeEnvironmentKeys(
  tx: Prisma.TransactionClient,
  organizationId: string,
  environmentId: string,
  actorId: string,
): Promise<void> {
  const keys = await tx.sdkKey.findMany({
    where: { environmentId, revokedAt: null },
    select: { keyId: true, type: true },
  });
  if (!keys.length) return;
  await tx.sdkKey.updateMany({
    where: { environmentId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await tx.sdkKeyAuditEvent.createMany({
    data: keys.map((key) => ({
      organizationId,
      environmentId,
      keyId: key.keyId,
      type: key.type,
      action: "REVOKE",
      actorId,
    })),
  });
}
