import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";

import type { Prisma } from "../generated/prisma/client.js";
import { PlanLimitsService } from "../plans/plan-limits.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { accountSetupEmail, formatRole, memberAddedEmail } from "./email-templates.js";
import { EmailService } from "./email.service.js";
import { parseMemberFilters, sortDirectoryEntries } from "./member-directory.util.js";
import { lockOrganization } from "./organization-lock.util.js";
import {
  createToken,
  hashToken,
  readEmail,
  readMemberRole,
  readRequiredText,
} from "./security.util.js";
import type {
  MemberDirectoryFilters,
  MemberDirectoryPage,
  MemberRole,
  MemberStatus,
} from "./types/member-directory.js";
import type { RemoveMembersResponse } from "./types/remove-members.js";
import type { AddMemberInput } from "./types/request-payloads.js";
import type { SessionUser } from "./types/session-user.js";
import { requireWorkspaceRole } from "./workspace-access.util.js";

const setupTokenTtlMs = 1000 * 60 * 60 * 24;
const memberPageSize = 50;

@Injectable()
export class MembershipService {
  private readonly logger = new Logger(MembershipService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly planLimits: PlanLimitsService,
  ) {}

  async list(
    actor: SessionUser,
    organizationId: string,
    filters: MemberDirectoryFilters,
  ): Promise<MemberDirectoryPage> {
    await this.requireMembership(actor.id, organizationId);
    if (!Number.isSafeInteger(filters.page) || filters.page < 1 || filters.page > 10_000) {
      throw new BadRequestException("Member page must be between 1 and 10,000");
    }
    const search = filters.search.trim();
    if (search.length > 120)
      throw new BadRequestException("Member search must be 120 characters or fewer");

    const roles = parseMemberFilters<MemberRole>(
      filters.roles,
      ["ADMIN", "MANAGER", "VIEWER"],
      "role",
    );
    const statuses = parseMemberFilters<MemberStatus>(
      filters.statuses,
      ["ACTIVE", "DEACTIVATED", "INVITED"],
      "status",
    );
    const includeActive = statuses.length === 0 || statuses.includes("ACTIVE");
    const includeDeactivated = statuses.length === 0 || statuses.includes("DEACTIVATED");
    const includeInvited = statuses.length === 0 || statuses.includes("INVITED");
    const roleFilter = roles.length > 0 ? { in: roles } : undefined;
    const memberUserFilter = {
      ...(!includeActive ? { deactivatedAt: { not: null } } : {}),
      ...(!includeDeactivated ? { deactivatedAt: null } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { email: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };
    const searchFilter = Object.keys(memberUserFilter).length
      ? {
          user: { is: memberUserFilter },
        }
      : {};
    const offset = (filters.page - 1) * memberPageSize;
    const candidateCount = offset + memberPageSize + 1;
    const [memberships, invitations] = await Promise.all([
      includeActive || includeDeactivated
        ? this.prisma.membership.findMany({
            where: { organizationId, ...(roleFilter ? { role: roleFilter } : {}), ...searchFilter },
            include: {
              user: { select: { id: true, email: true, name: true, deactivatedAt: true } },
            },
            orderBy: [{ user: { name: "asc" } }, { userId: "asc" }],
            take: candidateCount,
          })
        : Promise.resolve([]),
      includeInvited
        ? this.prisma.invitation.findMany({
            where: {
              organizationId,
              acceptedAt: null,
              expiresAt: { gt: new Date() },
              ...(roleFilter ? { role: roleFilter } : {}),
              ...(search ? { email: { contains: search, mode: "insensitive" as const } } : {}),
            },
            select: { id: true, email: true, role: true, createdAt: true },
            orderBy: [{ email: "asc" }, { id: "asc" }],
            take: candidateCount,
          })
        : Promise.resolve([]),
    ]);
    const sortedMembers = sortDirectoryEntries(memberships, invitations);
    const membersPage = sortedMembers.slice(offset, offset + memberPageSize + 1);
    return {
      members: membersPage.slice(0, memberPageSize),
      page: filters.page,
      hasMore: membersPage.length > memberPageSize,
    };
  }

  async remove(
    actor: SessionUser,
    organizationId: string,
    userIds: string[],
    invitationIds: string[],
  ): Promise<RemoveMembersResponse> {
    await this.requireAdmin(actor.id, organizationId);
    if (userIds.length + invitationIds.length === 0) {
      throw new BadRequestException("Select at least one member to remove");
    }
    if (userIds.includes(actor.id)) {
      throw new BadRequestException("You cannot remove yourself from this workspace");
    }

    return this.prisma.$transaction(async (tx) => {
      const memberships = await tx.membership.findMany({
        where: { organizationId, userId: { in: userIds } },
        select: { userId: true, role: true },
      });
      const invitations = await tx.invitation.findMany({
        where: {
          id: { in: invitationIds },
          organizationId,
          acceptedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: { id: true, role: true },
      });
      if (memberships.length !== userIds.length || invitations.length !== invitationIds.length) {
        throw new NotFoundException("One or more selected members were not found");
      }
      if (
        memberships.some((membership) => membership.role === "ADMIN") ||
        invitations.some((invitation) => invitation.role === "ADMIN")
      ) {
        throw new BadRequestException("Admins cannot be removed from this workspace");
      }

      const remainingAdmins = await tx.membership.count({
        where: { organizationId, role: "ADMIN", userId: { notIn: userIds } },
      });
      if (remainingAdmins === 0) {
        throw new BadRequestException("A workspace must have at least one admin");
      }

      const result = await tx.membership.deleteMany({
        where: { organizationId, userId: { in: userIds } },
      });
      const removedInvitations = await tx.invitation.deleteMany({
        where: { organizationId, id: { in: invitationIds } },
      });
      return { deletedCount: result.count + removedInvitations.count };
    });
  }

  async add(actor: SessionUser, organizationId: string, input: AddMemberInput) {
    await this.requireAdmin(actor.id, organizationId);
    const email = readEmail(input.email);
    const role = readMemberRole(input.role);
    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
    });

    if (existingUser) {
      if (existingUser.deactivatedAt) {
        throw new ConflictException("This account is deactivated");
      }
      if (existingUser.passwordHash && !existingUser.emailVerifiedAt) {
        throw new ConflictException(
          "This account has not verified its email address yet. Send an invitation instead.",
        );
      }
      const membership = await this.prisma.$transaction(async (tx) => {
        await this.assertRoomForMember(tx, organizationId);
        return tx.membership.create({
          data: { organizationId, userId: existingUser.id, role },
        });
      });
      try {
        await this.email.send(
          email,
          memberAddedEmail({
            name: existingUser.name,
            workspaceName: organization.name,
            roleLabel: formatRole(role),
            url: `${this.email.webUrl()}/workspaces/${organizationId}`,
            webUrl: this.email.webUrl(),
          }),
        );
      } catch (error) {
        this.logger.error(`Added-to-workspace email to ${email} failed`, error);
      }
      return { membership, setupRequired: false };
    }

    const name = readRequiredText(input.name, "Name");
    const token = createToken();
    const membership = await this.prisma.$transaction(async (tx) => {
      await this.assertRoomForMember(tx, organizationId);
      const user = await tx.user.create({ data: { email, name } });
      const newMembership = await tx.membership.create({
        data: { organizationId, userId: user.id, role },
      });
      await tx.accountToken.create({
        data: {
          userId: user.id,
          purpose: "SET_PASSWORD",
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + setupTokenTtlMs),
        },
      });
      return newMembership;
    });

    const url = `${this.email.webUrl()}/set-password?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
    try {
      await this.email.send(
        email,
        accountSetupEmail({
          name,
          workspaceName: organization.name,
          roleLabel: formatRole(role),
          url,
          webUrl: this.email.webUrl(),
        }),
      );
    } catch (error) {
      await this.prisma.user.delete({ where: { id: membership.userId } });
      throw error;
    }
    return { membership, setupRequired: true };
  }

  private async assertRoomForMember(tx: Prisma.TransactionClient, organizationId: string) {
    await lockOrganization(tx, organizationId);
    await this.planLimits.assertCanCreate("members", { organizationId }, tx);
  }

  private async requireMembership(userId: string, organizationId: string) {
    return requireWorkspaceRole(this.prisma, userId, organizationId);
  }

  private async requireAdmin(userId: string, organizationId: string): Promise<void> {
    const membership = await this.requireMembership(userId, organizationId);
    if (membership.role !== "ADMIN")
      throw new ForbiddenException("Only organization admins can manage members");
    await this.planLimits.assertWritable(organizationId);
  }
}
