import { ForbiddenException, HttpException, NotFoundException } from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service.js";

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
