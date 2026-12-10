import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";

import { PlanLimitsService } from "../plans/plan-limits.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { formatRole, invitationEmail } from "./email-templates.js";
import { EmailService } from "./email.service.js";
import { lockOrganization } from "./organization-lock.util.js";
import { createToken, hashToken, readEmail, readMemberRole } from "./security.util.js";
import type { CreateInvitationInput } from "./types/request-payloads.js";
import type { SessionUser } from "./types/session-user.js";
import { requireWorkspaceRole } from "./workspace-access.util.js";

const invitationTtlMs = 1000 * 60 * 60 * 24 * 7;

@Injectable()
export class InvitationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly planLimits: PlanLimitsService,
  ) {}

  async create(actor: SessionUser, organizationId: string, input: CreateInvitationInput) {
    await this.requireAdmin(actor.id, organizationId);
    const email = readEmail(input.email);
    const role = readMemberRole(input.role);
    this.email.assertConfigured();
    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
    });
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (
      user &&
      (await this.prisma.membership.findUnique({
        where: { organizationId_userId: { organizationId, userId: user.id } },
      }))
    ) {
      throw new ConflictException("User is already a member");
    }

    const token = createToken();
    const invitation = await this.prisma.$transaction(async (tx) => {
      await lockOrganization(tx, organizationId);
      await this.planLimits.assertCanCreate("members", { organizationId }, tx);
      return tx.invitation.create({
        data: {
          email,
          role,
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + invitationTtlMs),
          organizationId,
          invitedById: actor.id,
        },
      });
    });

    const url = user
      ? `${this.email.webUrl()}/`
      : `${this.email.webUrl()}/signup?invite=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
    try {
      await this.email.send(
        email,
        invitationEmail({
          workspaceName: organization.name,
          roleLabel: formatRole(role),
          inviterName: actor.name,
          existingAccount: Boolean(user),
          url,
          webUrl: this.email.webUrl(),
        }),
      );
    } catch (error) {
      await this.prisma.invitation.delete({ where: { id: invitation.id } });
      throw error;
    }
    return { id: invitation.id, email, role, expiresAt: invitation.expiresAt };
  }

  async pending(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.emailVerifiedAt) return [];
    return this.prisma.invitation.findMany({
      where: { email: user.email, acceptedAt: null, expiresAt: { gt: new Date() } },
      include: {
        organization: { select: { id: true, name: true } },
        invitedBy: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async accept(userId: string, invitationId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.emailVerifiedAt) {
      throw new ForbiddenException("Verify your email address before accepting invitations");
    }

    return this.prisma.$transaction(async (tx) => {
      const invitation = await tx.invitation.findUnique({ where: { id: invitationId } });
      if (
        !invitation ||
        invitation.email !== user.email ||
        invitation.acceptedAt ||
        invitation.expiresAt <= new Date()
      ) {
        throw new BadRequestException("Invitation is invalid or expired");
      }

      const membership = await tx.membership.create({
        data: { userId, organizationId: invitation.organizationId, role: invitation.role },
      });
      await tx.invitation.update({
        where: { id: invitation.id },
        data: { acceptedAt: new Date() },
      });
      return membership;
    });
  }

  private async requireAdmin(userId: string, organizationId: string): Promise<void> {
    const membership = await requireWorkspaceRole(this.prisma, userId, organizationId);
    if (membership.role !== "ADMIN")
      throw new ForbiddenException("Only organization admins can invite members");
    await this.planLimits.assertWritable(organizationId);
  }
}
