import { ForbiddenException, HttpException, NotFoundException } from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service.js";
import type { MemberRole } from "./types/member-directory.js";

export async function membershipMissingError(
  prisma: PrismaService,
  organizationId: string,
): Promise<HttpException> {
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { id: true },
  });
  return organization
    ? new ForbiddenException("You do not have access to this workspace")
    : new NotFoundException("Workspace not found");
}

export async function resolveWorkspaceRole(
  prisma: PrismaService,
  userId: string,
  organizationId: string,
): Promise<MemberRole | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isSuperAdmin: true },
  });
  if (user?.isSuperAdmin) {
    const organization = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true },
    });
    return organization ? "ADMIN" : null;
  }
  const membership = await prisma.membership.findUnique({
    where: { organizationId_userId: { organizationId, userId } },
    select: { role: true },
  });
  return membership?.role ?? null;
}

export async function requireWorkspaceRole(
  prisma: PrismaService,
  userId: string,
  organizationId: string,
): Promise<{ role: MemberRole }> {
  const role = await resolveWorkspaceRole(prisma, userId, organizationId);
  if (!role) throw await membershipMissingError(prisma, organizationId);
  return { role };
}
