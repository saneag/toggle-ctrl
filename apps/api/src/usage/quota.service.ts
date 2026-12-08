import { Injectable, Logger } from "@nestjs/common";

import { quotaEmail } from "../auth/email-templates.js";
import { EmailService } from "../auth/email.service.js";
import { PlanLimitsService } from "../plans/plan-limits.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { Clock } from "./clock.js";
import type { OrganizationQuotaState, QuotaStatus } from "./types/usage.types.js";
import { readUsageConfig } from "./usage.config.js";
import { UsageService } from "./usage.service.js";

const stateTtlMs = 60 * 60 * 1000;

@Injectable()
export class QuotaService {
  private readonly logger = new Logger(QuotaService.name);
  private readonly states = new Map<string, OrganizationQuotaState>();
  private readonly quota = readUsageConfig().freeMonthlyQuota;

  constructor(
    private readonly prisma: PrismaService,
    private readonly usage: UsageService,
    private readonly email: EmailService,
    private readonly clock: Clock,
    private readonly planLimits: PlanLimitsService,
  ) {}

  async check(organizationId: string): Promise<QuotaStatus> {
    const state = await this.getState(organizationId);
    if (!state.free || state.count < this.quota) return { blocked: false, retryAfterSeconds: 0 };
    const resetsAt = this.nextReset().getTime();
    return { blocked: true, retryAfterSeconds: Math.ceil((resetsAt - this.clock.now()) / 1000) };
  }

  onCounted(organizationId: string): void {
    const state = this.states.get(organizationId);
    if (!state?.free || state.month !== this.currentMonth()) return;
    state.count += 1;
    const thresholds: (80 | 100)[] = [80, 100];
    for (const threshold of thresholds) {
      if (state.count >= (this.quota * threshold) / 100 && !state.notified.has(threshold)) {
        state.notified.add(threshold);
        void this.sendNotice(organizationId, state.month, threshold);
      }
    }
  }

  async summary(
    organizationId: string,
  ): Promise<{ quota: number | null; monthToDate: number; resetsAt: Date }> {
    const state = await this.getState(organizationId);
    return {
      quota: state.free ? this.quota : null,
      monthToDate: await this.usage.monthToDate(organizationId),
      resetsAt: this.nextReset(),
    };
  }

  // Call after a plan change (for example an upgrade to Pro) so the new plan applies at once.
  invalidate(organizationId: string): void {
    this.states.delete(organizationId);
  }

  private nextReset(): Date {
    const now = new Date(this.clock.now());
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  }

  private currentMonth(): string {
    return new Date(this.clock.now()).toISOString().slice(0, 7);
  }

  private async getState(organizationId: string): Promise<OrganizationQuotaState> {
    const cached = this.states.get(organizationId);
    if (
      cached &&
      cached.month === this.currentMonth() &&
      this.clock.now() - cached.loadedAt < stateTtlMs
    ) {
      return cached;
    }
    const free = await this.planLimits.isFree(organizationId);
    const state: OrganizationQuotaState = {
      free,
      month: this.currentMonth(),
      count: free ? await this.usage.monthToDate(organizationId) : 0,
      loadedAt: this.clock.now(),
      notified: cached?.month === this.currentMonth() ? cached.notified : new Set(),
    };
    this.states.set(organizationId, state);
    return state;
  }

  private async sendNotice(
    organizationId: string,
    month: string,
    threshold: 80 | 100,
  ): Promise<void> {
    try {
      const claimed = await this.prisma.usageQuotaNotice.createMany({
        data: [{ organizationId, month, threshold }],
        skipDuplicates: true,
      });
      if (claimed.count === 0 || !this.email.isConfigured()) return;
      const organization = await this.prisma.organization.findUnique({
        where: { id: organizationId },
        select: {
          name: true,
          memberships: {
            where: { role: "ADMIN", user: { deletedAt: null, deactivatedAt: null } },
            select: { user: { select: { name: true, email: true } } },
          },
        },
      });
      for (const { user } of organization?.memberships ?? []) {
        await this.email.send(
          user.email,
          quotaEmail({
            name: user.name,
            workspaceName: organization!.name,
            threshold,
            quota: this.quota,
            url: `${this.email.webUrl()}/workspaces/${organizationId}`,
            webUrl: this.email.webUrl(),
          }),
        );
      }
    } catch (error) {
      this.logger.error(
        `Could not send the ${threshold}% quota email for ${organizationId}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}
