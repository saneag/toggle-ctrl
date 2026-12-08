import { Injectable } from "@nestjs/common";

import type { Prisma } from "../generated/prisma/client.js";
import type { Plan } from "../generated/prisma/enums.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { PlanLimitException, WorkspaceReadOnlyException } from "./plan-limit.exception.js";
import { planLimits } from "./plan-limits.js";
import type {
  PlanLimitContext,
  PlanLimitKind,
  PlanLimitValues,
  PlanOwner,
} from "./types/plans.types.js";

type Db = PrismaService | Prisma.TransactionClient;

const ownerSelect = { id: true, plan: true, isSuperAdmin: true } as const;

// Super admins' workspaces are treated as Pro.
export function effectivePlan(owner: Pick<PlanOwner, "plan" | "isSuperAdmin">): Plan {
  return owner.isSuperAdmin ? "PRO" : owner.plan;
}

@Injectable()
export class PlanLimitsService {
  constructor(private readonly prisma: PrismaService) {}

  async ownerOf(organizationId: string, db: Db = this.prisma): Promise<PlanOwner> {
    const organization = await db.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { owner: { select: ownerSelect } },
    });
    return organization.owner;
  }

  async limitsFor(organizationId: string, db: Db = this.prisma): Promise<PlanLimitValues> {
    return planLimits[effectivePlan(await this.ownerOf(organizationId, db))];
  }

  async isFree(organizationId: string): Promise<boolean> {
    return effectivePlan(await this.ownerOf(organizationId)) === "FREE";
  }

  // Workspaces use the user id; environments and members use the workspace id.
  async assertCanCreate(
    kind: PlanLimitKind,
    context: PlanLimitContext,
    db: Db = this.prisma,
  ): Promise<void> {
    const max = await this.maxFor(kind, context, db);
    if (max === null) return;
    if ((await this.countFor(kind, context, db)) >= max) throw new PlanLimitException(kind, max);
  }

  async isReadOnly(organizationId: string, db: Db = this.prisma): Promise<boolean> {
    const owner = await this.ownerOf(organizationId, db);
    if (effectivePlan(owner) === "PRO") return false;
    return (await this.oldestOwnedId(owner.id, db)) !== organizationId;
  }

  async assertWritable(organizationId: string, db: Db = this.prisma): Promise<void> {
    if (await this.isReadOnly(organizationId, db)) throw new WorkspaceReadOnlyException();
  }

  async oldestOwnedId(ownerId: string, db: Db = this.prisma): Promise<string | undefined> {
    const oldest = await db.organization.findFirst({
      where: { ownerId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true },
    });
    return oldest?.id;
  }

  private async maxFor(
    kind: PlanLimitKind,
    context: PlanLimitContext,
    db: Db,
  ): Promise<number | null> {
    if (kind === "workspaces") {
      const user = await db.user.findUniqueOrThrow({
        where: { id: context.userId },
        select: ownerSelect,
      });
      return planLimits[effectivePlan(user)].workspaces;
    }
    return (await this.limitsFor(context.organizationId!, db))[kind];
  }

  private async countFor(kind: PlanLimitKind, context: PlanLimitContext, db: Db): Promise<number> {
    const { userId, organizationId } = context;
    if (kind === "workspaces") return db.organization.count({ where: { ownerId: userId } });
    if (kind === "environments") return db.environment.count({ where: { organizationId } });
    const [members, invitations] = await Promise.all([
      db.membership.count({ where: { organizationId } }),
      db.invitation.count({
        where: { organizationId, acceptedAt: null, expiresAt: { gt: new Date() } },
      }),
    ]);
    return members + invitations;
  }
}
