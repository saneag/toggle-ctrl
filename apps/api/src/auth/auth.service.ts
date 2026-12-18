import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service.js";
import { passwordResetEmail, verifyEmailEmail } from "./email-templates.js";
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
import type { EmailContent } from "./types/email-message.js";
import type { LoginInput, SignUpInput } from "./types/request-payloads.js";

const passwordResetTtlMs = 1000 * 60 * 60;
const passwordResetCooldownMs = 1000 * 60;
const verifyEmailTtlMs = 1000 * 60 * 60 * 24;
const verifyEmailCooldownMs = 1000 * 60;
// Compared against when no account matches, so failed logins take the same time either way.
const dummyPasswordHash = hashPassword("dummy-password-for-timing");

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
      this.prisma.accountToken.deleteMany({ where: { userId: user.id, purpose: "SET_PASSWORD" } }),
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
    this.sendInBackground(
      email,
      passwordResetEmail({ name: user.name, url, webUrl: this.email.webUrl() }),
      "Password reset",
      url,
    );
  }

  async verifyEmail(token: unknown): Promise<void> {
    if (typeof token !== "string" || !token.trim() || token.length > 256) {
      throw new BadRequestException("Verification link is invalid or expired");
    }
    await this.prisma.$transaction(async (tx) => {
      const verifyToken = await tx.accountToken.findUnique({
        where: { tokenHash: hashToken(token) },
        include: { user: { select: { deactivatedAt: true, deletedAt: true } } },
      });
      if (
        !verifyToken ||
        verifyToken.purpose !== "VERIFY_EMAIL" ||
        verifyToken.expiresAt <= new Date() ||
        verifyToken.user.deactivatedAt ||
        verifyToken.user.deletedAt
      ) {
        throw new BadRequestException("Verification link is invalid or expired");
      }
      await tx.user.update({
        where: { id: verifyToken.userId },
        data: { emailVerifiedAt: new Date() },
      });
      await tx.accountToken.deleteMany({
        where: { userId: verifyToken.userId, purpose: "VERIFY_EMAIL" },
      });
    });
  }

  async resendVerificationEmail(userId: string): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { emailVerifiedAt: true },
    });
    if (user.emailVerifiedAt) {
      throw new BadRequestException("Your email address is already verified");
    }
    const recent = await this.prisma.accountToken.findFirst({
      where: {
        userId,
        purpose: "VERIFY_EMAIL",
        createdAt: { gt: new Date(Date.now() - verifyEmailCooldownMs) },
      },
      select: { id: true },
    });
    if (recent) return;
    await this.sendVerificationEmail(userId);
  }

  async signUp(input: SignUpInput, invitationToken?: string) {
    // To reopen signup, set AUTH_SIGNUP_ENABLED=true in the API environment.
    if (process.env.AUTH_SIGNUP_ENABLED === "false") {
      throw new ForbiddenException("Sign-up is currently closed");
    }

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
          data: { email, name, passwordHash, ...termsAcceptanceData() },
        });
        userId = user.id;
      }
      await this.sendVerificationEmail(userId);
    }

    return this.sessions.create(userId);
  }

  async login(input: LoginInput) {
    const email = readEmail(input.email);
    const password = readLoginPassword(input.password);

    // To allow other accounts, clear AUTH_LOGIN_ALLOWLIST in the API environment.
    const allowedEmails = (process.env.AUTH_LOGIN_ALLOWLIST ?? "")
      .split(",")
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean);
    const user =
      allowedEmails.length && !allowedEmails.includes(email)
        ? null
        : await this.prisma.user.findUnique({ where: { email } });
    const passwordMatches = await checkPassword(
      password,
      user?.passwordHash ?? (await dummyPasswordHash),
    );
    if (!user?.passwordHash || user.deactivatedAt || user.deletedAt || !passwordMatches) {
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
        data: { email, name, passwordHash, ...termsAcceptanceData() },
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

  private async sendVerificationEmail(userId: string): Promise<void> {
    const token = createToken();
    const [user] = await this.prisma.$transaction([
      this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { email: true, name: true },
      }),
      this.prisma.accountToken.deleteMany({ where: { userId, purpose: "VERIFY_EMAIL" } }),
      this.prisma.accountToken.create({
        data: {
          userId,
          purpose: "VERIFY_EMAIL",
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + verifyEmailTtlMs),
        },
      }),
    ]);
    const url = `${this.email.webUrl()}/verify-email?token=${encodeURIComponent(token)}`;
    this.sendInBackground(
      user.email,
      verifyEmailEmail({ name: user.name, url, webUrl: this.email.webUrl() }),
      "Email verification",
      url,
    );
  }

  // Not awaited so the response time does not reveal whether an email was sent.
  // Links are logged only outside production, because they grant account access.
  private sendInBackground(to: string, content: EmailContent, label: string, url: string): void {
    const logLink = () => {
      if (process.env.NODE_ENV !== "production")
        this.logger.warn(`${label} link for ${to}: ${url}`);
    };
    if (!this.email.isConfigured()) {
      this.logger.warn(`SMTP is not configured, so the ${label.toLowerCase()} email was not sent.`);
      logLink();
      return;
    }
    this.email.send(to, content).catch((error: unknown) => {
      this.logger.error(`${label} email to ${to} failed`, error);
      logLink();
    });
  }
}
