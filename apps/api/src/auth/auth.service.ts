import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service.js";
import { passwordResetEmail } from "./email-templates.js";
import { EmailService } from "./email.service.js";
import { defaultEnvironmentData } from "./environment.util.js";
import {
  checkPassword,
  createToken,
  hashPassword,
  hashToken,
  readEmail,
  readLoginPassword,
  readPassword,
  readRequiredText,
} from "./security.util.js";
import { SessionService } from "./session.service.js";
import { readTermsAcceptance, termsAcceptanceData } from "./terms.util.js";
import type { LoginInput, SignUpInput } from "./types/request-payloads.js";

const passwordResetTtlMs = 1000 * 60 * 60;
const passwordResetCooldownMs = 1000 * 60;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
    private readonly email: EmailService,
  ) {}

  async requestPasswordReset(value: unknown): Promise<void> {
    const email = readEmail(value);
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, deactivatedAt: true, deletedAt: true },
    });
    if (!user || user.deactivatedAt || user.deletedAt) return;

    const recent = await this.prisma.accountToken.findFirst({
      where: {
        userId: user.id,
        purpose: "SET_PASSWORD",
        createdAt: { gt: new Date(Date.now() - passwordResetCooldownMs) },
      },
      select: { id: true },
    });
    if (recent) return;

    const token = createToken();
    await this.prisma.$transaction([
      this.prisma.accountToken.deleteMany({ where: { userId: user.id } }),
      this.prisma.accountToken.create({
        data: {
          userId: user.id,
          purpose: "SET_PASSWORD",
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + passwordResetTtlMs),
        },
      }),
    ]);

    const url = `${this.email.webUrl()}/set-password?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
    if (!this.email.isConfigured()) {
      this.logger.warn(`SMTP is not configured. Password reset link for ${email}: ${url}`);
      return;
    }
    try {
      await this.email.send(
        email,
        passwordResetEmail({ name: user.name, url, webUrl: this.email.webUrl() }),
      );
    } catch (error) {
      this.logger.error(`Password reset email to ${email} failed`, error);
      if (process.env.NODE_ENV !== "production") this.logger.warn(`Password reset link: ${url}`);
    }
  }

  async signUp(input: SignUpInput, invitationToken?: string) {
    const email = readEmail(input.email);
    const name = readRequiredText(input.name, "Name");
    readTermsAcceptance(input.acceptTerms);
    const passwordHash = await hashPassword(readPassword(input.password));

    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException("An account with this email already exists");
    }

    let userId: string;
    if (invitationToken) {
      userId = await this.signUpFromInvitation(email, name, passwordHash, invitationToken);
    } else {
      const organizationName =
        input.organizationName === undefined
          ? undefined
          : readRequiredText(input.organizationName, "Organization name");
      if (organizationName) {
        userId = await this.createFirstOrganization(email, name, passwordHash, organizationName);
      } else {
        const user = await this.prisma.user.create({
          data: {
            email,
            name,
            passwordHash,
            emailVerifiedAt: new Date(),
            ...termsAcceptanceData(),
          },
        });
        userId = user.id;
      }
    }

    return this.sessions.create(userId);
  }

  async login(input: LoginInput) {
    const email = readEmail(input.email);
    const password = readLoginPassword(input.password);

    const user = await this.prisma.user.findUnique({ where: { email } });
    if (
      !user?.passwordHash ||
      user.deactivatedAt ||
      user.deletedAt ||
      !(await checkPassword(password, user.passwordHash))
    ) {
      throw new UnauthorizedException("Invalid email or password");
    }

    return this.sessions.create(user.id);
  }

  async acceptTerms(userId: string) {
    await this.prisma.user.update({ where: { id: userId }, data: termsAcceptanceData() });
    return this.sessions.userView(userId);
  }

  async updateProfile(userId: string, value: unknown) {
    const name = readRequiredText(value, "Name");
    return this.prisma.user.update({
      where: { id: userId },
      data: { name },
      select: {
        id: true,
        name: true,
        email: true,
        plan: true,
        planSource: true,
        isSuperAdmin: true,
      },
    });
  }

  async changePassword(
    userId: string,
    sessionId: string,
    currentPasswordValue: unknown,
    newPasswordValue: unknown,
  ): Promise<void> {
    const currentPassword = readLoginPassword(currentPasswordValue);
    const newPassword = readPassword(newPasswordValue);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.passwordHash || !(await checkPassword(currentPassword, user.passwordHash))) {
      throw new UnauthorizedException("Current password is incorrect");
    }
    if (await checkPassword(newPassword, user.passwordHash)) {
      throw new BadRequestException("Choose a password you have not used for this account");
    }

    const passwordHash = await hashPassword(newPassword);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      this.prisma.session.deleteMany({ where: { userId, id: { not: sessionId } } }),
    ]);
  }

  async setPassword(token: string, value: unknown) {
    const tokenHash = hashToken(token);
    const passwordHash = await hashPassword(readPassword(value));

    const userId = await this.prisma.$transaction(async (tx) => {
      const setupToken = await tx.accountToken.findUnique({ where: { tokenHash } });
      if (
        !setupToken ||
        setupToken.purpose !== "SET_PASSWORD" ||
        setupToken.expiresAt <= new Date()
      ) {
        throw new BadRequestException("Setup link is invalid or expired");
      }

      const user = await tx.user.findUniqueOrThrow({
        where: { id: setupToken.userId },
        select: { deactivatedAt: true, deletedAt: true },
      });
      if (user.deactivatedAt || user.deletedAt) {
        throw new BadRequestException("This account is deactivated");
      }

      await tx.user.update({
        where: { id: setupToken.userId },
        data: { passwordHash, emailVerifiedAt: new Date() },
      });
      await tx.accountToken.delete({ where: { id: setupToken.id } });
      await tx.session.deleteMany({ where: { userId: setupToken.userId } });
      return setupToken.userId;
    });

    return this.sessions.create(userId);
  }

  async deactivate(userId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.user.updateMany({
        where: { id: userId, deactivatedAt: null },
        data: { deactivatedAt: new Date() },
      });
      if (!result.count) throw new UnauthorizedException();

      await tx.session.deleteMany({ where: { userId } });
      await tx.accountToken.deleteMany({ where: { userId } });
    });
  }

  async deleteAccount(userId: string, confirmationEmail: unknown, passwordValue: unknown) {
    const email = readEmail(confirmationEmail);
    const password = readLoginPassword(passwordValue);

    await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (
        !user ||
        user.deletedAt ||
        user.email !== email ||
        !user.passwordHash ||
        !(await checkPassword(password, user.passwordHash))
      ) {
        throw new UnauthorizedException("Account confirmation failed");
      }

      const ownedWorkspaces = await tx.organization.findMany({
        where: { ownerId: userId },
        select: { name: true },
        orderBy: { name: "asc" },
      });
      if (ownedWorkspaces.length) {
        const names = ownedWorkspaces.map((workspace) => workspace.name);
        throw new ConflictException({
          message: `Transfer or delete these workspaces before deleting your account: ${names.join(", ")}.`,
          workspaces: names,
        });
      }

      await tx.invitation.deleteMany({
        where: { OR: [{ invitedById: userId }, { email: user.email }] },
      });
      await tx.membership.deleteMany({ where: { userId } });
      await tx.session.deleteMany({ where: { userId } });
      await tx.accountToken.deleteMany({ where: { userId } });
      const deletedAt = new Date();
      await tx.user.update({
        where: { id: userId },
        data: {
          email: `deleted-${user.id}@deleted.invalid`,
          name: "Deleted user",
          passwordHash: null,
          emailVerifiedAt: null,
          deactivatedAt: deletedAt,
          deletedAt,
        },
      });
    });
  }

  private async createFirstOrganization(
    email: string,
    name: string,
    passwordHash: string,
    organizationName: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email, name, passwordHash, emailVerifiedAt: new Date(), ...termsAcceptanceData() },
      });
      const organization = await tx.organization.create({
        data: {
          name: organizationName,
          ownerId: user.id,
          environments: { create: defaultEnvironmentData(user.id) },
        },
      });
      await tx.membership.create({
        data: { userId: user.id, organizationId: organization.id, role: "ADMIN" },
      });
      return user.id;
    });
  }

  private async signUpFromInvitation(
    email: string,
    name: string,
    passwordHash: string,
    token: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const invitation = await tx.invitation.findUnique({ where: { tokenHash: hashToken(token) } });
      if (!invitation || invitation.acceptedAt || invitation.expiresAt <= new Date()) {
        throw new BadRequestException("Invitation is invalid or expired");
      }
      if (invitation.email !== email)
        throw new BadRequestException("Invitation email does not match");

      const user = await tx.user.create({
        data: { email, name, passwordHash, emailVerifiedAt: new Date(), ...termsAcceptanceData() },
      });
      await tx.membership.create({
        data: { userId: user.id, organizationId: invitation.organizationId, role: invitation.role },
      });
      await tx.invitation.update({
        where: { id: invitation.id },
        data: { acceptedAt: new Date() },
      });
      return user.id;
    });
  }
}
