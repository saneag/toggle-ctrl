import { HttpException, HttpStatus, Injectable } from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service.js";

const exportIntervalMs = 60 * 60 * 1000;
const maxAuditEvents = 10_000;

@Injectable()
export class DataExportService {
  constructor(private readonly prisma: PrismaService) {}

  async exportUserData(userId: string) {
    const claimed = await this.prisma.user.updateMany({
      where: {
        id: userId,
        OR: [
          { lastDataExportAt: null },
          { lastDataExportAt: { lt: new Date(Date.now() - exportIntervalMs) } },
        ],
      },
      data: { lastDataExportAt: new Date() },
    });
    if (!claimed.count) {
      throw new HttpException(
        "You can download your data once per hour",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const profile = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        plan: true,
        createdAt: true,
        termsAcceptedAt: true,
        termsVersion: true,
      },
    });
    const memberships = await this.prisma.membership.findMany({
      where: { userId },
      select: {
        role: true,
        createdAt: true,
        organization: { select: { id: true, name: true } },
      },
    });
    const ownedWorkspaces = await this.prisma.organization.findMany({
      where: { ownerId: userId },
      select: {
        id: true,
        name: true,
        createdAt: true,
        environments: {
          orderBy: { position: "asc" },
          select: { id: true, name: true, isProtected: true, createdAt: true },
        },
        featureToggles: {
          select: {
            id: true,
            name: true,
            description: true,
            createdAt: true,
            archivedAt: true,
            environmentStates: {
              select: { environmentId: true, enabled: true, targeting: true, updatedAt: true },
            },
          },
        },
      },
    });
    const auditEvents = await this.prisma.featureToggleAuditEvent.findMany({
      // Skip workspaces the user has left, so the export never shows their targeting rules.
      where: {
        actorId: userId,
        featureToggle: {
          organization: { OR: [{ ownerId: userId }, { memberships: { some: { userId } } }] },
        },
      },
      orderBy: { createdAt: "desc" },
      take: maxAuditEvents,
      select: {
        id: true,
        featureToggleId: true,
        environmentId: true,
        action: true,
        beforeState: true,
        afterState: true,
        createdAt: true,
      },
    });

    return { exportedAt: new Date(), profile, memberships, ownedWorkspaces, auditEvents };
  }
}
