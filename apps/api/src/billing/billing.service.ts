import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";

import { randomUUID } from "node:crypto";

import {
  paymentFailedEmail,
  proEndedEmail,
  subscriptionCanceledEmail,
} from "../auth/email-templates.js";
import { EmailService } from "../auth/email.service.js";
import type { BillingInterval } from "../generated/prisma/enums.js";
import { effectivePlan } from "../plans/plan-limits.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { QuotaService } from "../usage/quota.service.js";
import { BILLING_PROVIDER } from "./billing-provider.factory.js";
import { FAKE_SIGNATURE_HEADER, FakeBillingProvider } from "./fake-billing-provider.js";
import { PAST_DUE_GRACE_MS, planForSubscription } from "./subscription-plan.js";
import type {
  BillingProvider,
  NormalizedBillingEvent,
  SubscriptionView,
} from "./types/billing.types.js";

const fakePeriodDays: Record<BillingInterval, number> = { MONTH: 30, YEAR: 365 };

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly quota: QuotaService,
    @Inject(BILLING_PROVIDER) private readonly provider: BillingProvider | null,
  ) {}

  async getSubscription(userId: string): Promise<SubscriptionView> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { plan: true, planSource: true, isSuperAdmin: true, subscription: true },
    });
    const subscription = user.subscription;
    return {
      enabled: this.provider !== null,
      plan: effectivePlan(user),
      planSource: user.planSource,
      status: subscription?.status ?? null,
      interval: subscription?.interval ?? null,
      currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd ?? false,
    };
  }

  async createCheckout(userId: string, interval: BillingInterval): Promise<{ url: string }> {
    const provider = this.requireProvider();
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, email: true, planSource: true, subscription: true },
    });
    if (user.planSource === "MANUAL") {
      throw new ConflictException("Your plan was set by an administrator.");
    }
    const status = user.subscription?.status;
    if (status === "ACTIVE" || status === "TRIALING" || status === "PAST_DUE") {
      throw new ConflictException("You already have a subscription. Manage it from the plan page.");
    }
    const webUrl = this.email.webUrl();
    return provider.createCheckout({
      userId: user.id,
      email: user.email,
      interval,
      successUrl: `${webUrl}/settings/plan?checkout=success`,
      cancelUrl: `${webUrl}/settings/plan`,
    });
  }

  async createPortal(userId: string): Promise<{ url: string }> {
    const provider = this.requireProvider();
    const subscription = await this.prisma.subscription.findUnique({ where: { userId } });
    if (!subscription) throw new NotFoundException("You do not have a subscription.");
    return provider.createPortalSession({
      customerId: subscription.providerCustomerId,
      returnUrl: `${this.email.webUrl()}/settings/plan`,
    });
  }

  async handleWebhook(
    providerName: string,
    rawBody: Buffer | undefined,
    headers: Record<string, string>,
  ): Promise<{ duplicate: boolean }> {
    const provider = this.requireProvider();
    if (provider.name !== providerName) throw new NotFoundException();
    if (!rawBody) throw new BadRequestException("Webhook body is missing");

    const event = await provider.parseWebhook(rawBody, headers);
    const stored = await this.storeEvent(provider.name, event);
    // A retry of a stored event still re-syncs the plan, in case the first delivery failed after storing.
    if (!stored.isNew) {
      await this.syncPlan(event.userId);
      return { duplicate: true };
    }
    if (stored.userFound) {
      await this.syncPlan(event.userId);
      await this.sendEventEmail(event);
    }
    return { duplicate: false };
  }

  async syncPlan(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, plan: true, planSource: true, subscription: true },
    });
    if (!user || user.planSource === "MANUAL") return;

    const plan = planForSubscription(user.subscription, new Date());
    if (plan === user.plan) return;

    await this.prisma.user.update({
      where: { id: userId },
      data: { plan, planSource: plan === "PRO" ? "SUBSCRIPTION" : "DEFAULT" },
    });
    const owned = await this.prisma.organization.findMany({
      where: { ownerId: userId },
      select: { id: true },
    });
    for (const { id } of owned) this.quota.invalidate(id);

    if (plan === "FREE" && user.subscription) {
      await this.sendEmail(user, "proEnded", user.subscription.currentPeriodEnd);
    }
  }

  // Safety net for missed webhooks: re-check subscriptions whose period or grace may have ended.
  async syncDue(): Promise<void> {
    const users = await this.prisma.user.findMany({
      where: {
        OR: [
          {
            plan: "PRO",
            planSource: "SUBSCRIPTION",
            subscription: { status: { in: ["CANCELED", "PAST_DUE", "EXPIRED"] } },
          },
          {
            plan: "FREE",
            planSource: "DEFAULT",
            subscription: { status: { in: ["ACTIVE", "TRIALING"] } },
          },
        ],
      },
      select: { id: true },
    });
    for (const { id } of users) await this.syncPlan(id);
  }

  // Development only: stands in for the provider's checkout page and its webhook.
  async completeFakeCheckout(
    userId: string,
    interval: BillingInterval,
    successUrl: string,
  ): Promise<string> {
    const provider = this.provider;
    if (!(provider instanceof FakeBillingProvider)) throw new NotFoundException();
    if (!sameOrigin(successUrl, this.email.webUrl())) {
      throw new BadRequestException("successUrl must point to the web app");
    }
    const periodEnd = new Date(Date.now() + fakePeriodDays[interval] * 24 * 60 * 60 * 1000);
    const body = Buffer.from(
      JSON.stringify({
        id: `evt_${randomUUID()}`,
        type: "subscription.created",
        customerId: `cus_${userId}`,
        subscriptionId: `sub_${userId}`,
        userId,
        status: "ACTIVE",
        interval,
        currentPeriodEnd: periodEnd.toISOString(),
        cancelAtPeriodEnd: false,
      }),
    );
    await this.handleWebhook("fake", body, { [FAKE_SIGNATURE_HEADER]: provider.signBody(body) });
    return successUrl;
  }

  private requireProvider(): BillingProvider {
    if (!this.provider) throw new ServiceUnavailableException("Billing is not configured.");
    return this.provider;
  }

  // The event row and the subscription change commit together, so a retry is a safe no-op.
  private async storeEvent(
    provider: string,
    event: NormalizedBillingEvent,
  ): Promise<{ isNew: boolean; userFound: boolean }> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.billingEvent.create({
          data: {
            provider,
            providerEventId: event.id,
            type: event.type,
            payload: { ...event, currentPeriodEnd: event.currentPeriodEnd.toISOString() },
          },
        });
        const user = await tx.user.findUnique({
          where: { id: event.userId },
          select: { id: true },
        });
        if (!user) {
          this.logger.warn(`Billing event ${event.id} references an unknown user`);
          return { isNew: true, userFound: false };
        }
        const data = {
          provider,
          providerCustomerId: event.customerId,
          providerSubscriptionId: event.subscriptionId,
          status: event.status,
          interval: event.interval,
          currentPeriodEnd: event.currentPeriodEnd,
          cancelAtPeriodEnd: event.cancelAtPeriodEnd,
        };
        await tx.subscription.upsert({
          where: { userId: event.userId },
          create: { userId: event.userId, ...data },
          update: data,
        });
        return { isNew: true, userFound: true };
      });
    } catch (error) {
      if ((error as { code?: string }).code === "P2002") return { isNew: false, userFound: false };
      throw error;
    }
  }

  private async sendEventEmail(event: NormalizedBillingEvent): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: event.userId },
      select: { name: true, email: true },
    });
    if (!user) return;
    if (event.type === "payment.failed") {
      await this.sendEmail(
        user,
        "paymentFailed",
        new Date(event.currentPeriodEnd.getTime() + PAST_DUE_GRACE_MS),
        event.customerId,
      );
    } else if (event.type === "subscription.canceled") {
      await this.sendEmail(user, "canceled", event.currentPeriodEnd);
    }
  }

  private async sendEmail(
    user: { name: string; email: string },
    kind: "paymentFailed" | "canceled" | "proEnded",
    date: Date,
    customerId?: string,
  ): Promise<void> {
    if (!this.email.isConfigured()) return;
    try {
      const webUrl = this.email.webUrl();
      const planUrl = `${webUrl}/settings/plan`;
      const input = { name: user.name, date, url: planUrl, webUrl };
      if (kind === "paymentFailed") {
        const portal = customerId
          ? await this.provider
              ?.createPortalSession({ customerId, returnUrl: planUrl })
              .catch(() => null)
          : null;
        await this.email.send(
          user.email,
          paymentFailedEmail({ ...input, url: portal?.url ?? planUrl }),
        );
      } else if (kind === "canceled") {
        await this.email.send(user.email, subscriptionCanceledEmail(input));
      } else {
        await this.email.send(user.email, proEndedEmail(input));
      }
    } catch (error) {
      this.logger.error(
        `Could not send the ${kind} billing email`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}

function sameOrigin(url: string, expected: string): boolean {
  try {
    return new URL(url).origin === new URL(expected).origin;
  } catch {
    return false;
  }
}
