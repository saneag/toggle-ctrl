import { ForbiddenException, NotFoundException } from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service.js";
import { featureToggleUserInclude } from "./feature-toggle.util.js";
import { membershipMissingError } from "./workspace-access.util.js";

export async function requireFeatureToggleMembership(
  prisma: PrismaService,
  userId: string,
  organizationId: string,
) {
  const membership = await prisma.membership.findUnique({
    where: { organizationId_userId: { organizationId, userId } },
    select: { role: true },
  });
  if (!membership) throw await membershipMissingError(prisma, organizationId);
  return membership;
}

export async function requireFeatureToggleManager(
  prisma: PrismaService,
  userId: string,
  organizationId: string,
) {
  const membership = await requireFeatureToggleMembership(prisma, userId, organizationId);
  if (membership.role === "VIEWER") {
    throw new ForbiddenException("Manager or Admin access is required");
  }
}

export async function requireFeatureToggleAdmin(
  prisma: PrismaService,
  userId: string,
  organizationId: string,
) {
  const membership = await requireFeatureToggleMembership(prisma, userId, organizationId);
  if (membership.role !== "ADMIN") throw new ForbiddenException("Admin access is required");
}

export async function findFeatureToggle(
  prisma: PrismaService,
  organizationId: string,
  toggleId: string,
) {
  const toggle = await prisma.featureToggle.findFirst({
    where: { id: toggleId, organizationId },
    include: featureToggleUserInclude,
  });
  if (!toggle) throw new NotFoundException("Feature toggle not found");
  return toggle;
}

export async function findActiveFeatureToggle(
  prisma: PrismaService,
  organizationId: string,
  toggleId: string,
) {
  const toggle = await prisma.featureToggle.findFirst({
    where: { id: toggleId, organizationId, archivedAt: null },
    include: featureToggleUserInclude,
  });
  if (!toggle) throw new NotFoundException("Feature toggle not found");
  return toggle;
}
