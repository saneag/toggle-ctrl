import { Injectable } from "@nestjs/common";

import { limitReachedMessage, planLimits } from "../plans/plan-limits.js";
import { effectivePlan } from "../plans/plan-limits.service.js";
import type { PlanLimitKind } from "../plans/types/plans.types.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { UsageService } from "../usage/usage.service.js";
import type { PlanLimitView, PlanReport } from "./types/plan-report.types.js";

@Injectable()
export class PlanReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usage: UsageService,
  ) {}

  async get(userId: string): Promise<PlanReport> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { plan: true, planSource: true, isSuperAdmin: true },
    });
    const plan = effectivePlan(user);
    const limits = planLimits[plan];
    const limitView = (kind: PlanLimitKind): PlanLimitView => {
      const max = limits[kind];
      return { max, message: max === null ? null : limitReachedMessage(kind, max) };
    };

    const organizations = await this.prisma.organization.findMany({
      where: { ownerId: userId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        name: true,
        _count: { select: { environments: true, memberships: true } },
      },
    });
    const invitations = await this.prisma.invitation.groupBy({
      by: ["organizationId"],
      where: {
        organizationId: { in: organizations.map(({ id }) => id) },
        acceptedAt: null,
        expiresAt: { gt: new Date() },
      },
      _count: { _all: true },
    });
    const pendingByOrganization = new Map(
      invitations.map((item) => [item.organizationId, item._count._all]),
    );

    const workspaces = [];
    for (const [index, organization] of organizations.entries()) {
      workspaces.push({
        id: organization.id,
        name: organization.name,
        readOnly: plan === "FREE" && index > 0,
        environments: organization._count.environments,
        members:
          organization._count.memberships + (pendingByOrganization.get(organization.id) ?? 0),
        sdkRequests: await this.usage.monthToDate(organization.id),
      });
    }

    return {
      plan,
      planSource: user.planSource,
      limits: {
        workspaces: limitView("workspaces"),
        environments: limitView("environments"),
        members: limitView("members"),
      },
      monthlySdkRequests: limits.monthlySdkRequests,
      workspaces,
    };
  }
}
