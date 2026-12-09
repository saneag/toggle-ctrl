import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service.js";
import { inactivityWarningEmail } from "./email-templates.js";
import { EmailService } from "./email.service.js";

const dayMs = 24 * 60 * 60 * 1000;
const inactiveDays = 730;
const checkIntervalMs = dayMs;

@Injectable()
export class InactivityWarningService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(InactivityWarningService.name);
  private interval: NodeJS.Timeout | undefined;

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.run();
    this.interval = setInterval(() => void this.run(), checkIntervalMs);
    this.interval.unref();
  }

  onModuleDestroy(): void {
    if (this.interval) clearInterval(this.interval);
  }

  // The 7-day warning goes first so an account past both thresholds gets one email, not two.
  async run(): Promise<void> {
    try {
      if (!this.email.isConfigured()) return;
      await this.sendWarnings(7);
      await this.sendWarnings(30);
    } catch (error) {
      this.logger.error(
        "Could not send inactivity warnings",
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  private async sendWarnings(daysLeft: 7 | 30): Promise<void> {
    const markerField = daysLeft === 7 ? "inactivityWarning7SentAt" : "inactivityWarning30SentAt";
    const users = await this.prisma.user.findMany({
      where: {
        deactivatedAt: null,
        deletedAt: null,
        [markerField]: null,
        lastActiveAt: { lte: new Date(Date.now() - (inactiveDays - daysLeft) * dayMs) },
        ownedOrganizations: { some: {} },
      },
      select: {
        id: true,
        email: true,
        name: true,
        lastActiveAt: true,
        ownedOrganizations: { select: { name: true } },
      },
    });

    for (const user of users) {
      try {
        await this.email.send(
          user.email,
          inactivityWarningEmail({
            name: user.name,
            workspaceNames: user.ownedOrganizations.map((workspace) => workspace.name),
            deletionDate: new Date(user.lastActiveAt.getTime() + inactiveDays * dayMs),
            daysLeft,
            url: `${this.email.webUrl()}/`,
            webUrl: this.email.webUrl(),
          }),
        );
        const sentAt = new Date();
        await this.prisma.user.update({
          where: { id: user.id },
          data:
            daysLeft === 7
              ? { inactivityWarning7SentAt: sentAt, inactivityWarning30SentAt: sentAt }
              : { inactivityWarning30SentAt: sentAt },
        });
      } catch (error) {
        this.logger.error(`Inactivity warning to ${user.email} failed`, error);
      }
    }
  }
}
