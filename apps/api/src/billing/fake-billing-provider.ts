import { BadRequestException, UnauthorizedException } from "@nestjs/common";

import { createHmac, timingSafeEqual } from "node:crypto";

import type { BillingInterval, SubscriptionStatus } from "../generated/prisma/enums.js";
import type {
  BillingEventType,
  BillingProvider,
  CheckoutInput,
  NormalizedBillingEvent,
  PortalInput,
} from "./types/billing.types.js";

const eventTypes: BillingEventType[] = [
  "subscription.created",
  "subscription.updated",
  "subscription.canceled",
  "payment.failed",
  "payment.succeeded",
];
const statuses: SubscriptionStatus[] = ["ACTIVE", "TRIALING", "PAST_DUE", "CANCELED", "EXPIRED"];
const intervals: BillingInterval[] = ["MONTH", "YEAR"];

export const FAKE_SIGNATURE_HEADER = "x-fake-signature";

// For development and tests only. The body is the normalized event as JSON, signed with HMAC-SHA256.
export class FakeBillingProvider implements BillingProvider {
  readonly name = "fake";

  constructor(
    private readonly apiUrl: string,
    private readonly secret: string,
  ) {}

  signBody(body: string | Buffer): string {
    return createHmac("sha256", this.secret).update(body).digest("hex");
  }

  async createCheckout(input: CheckoutInput): Promise<{ url: string }> {
    const query = new URLSearchParams({
      userId: input.userId,
      interval: input.interval,
      successUrl: input.successUrl,
    });
    return { url: `${this.apiUrl}/api/billing/fake/checkout?${query.toString()}` };
  }

  async createPortalSession(input: PortalInput): Promise<{ url: string }> {
    return { url: input.returnUrl };
  }

  async parseWebhook(
    rawBody: Buffer,
    headers: Record<string, string>,
  ): Promise<NormalizedBillingEvent> {
    const signature = Buffer.from(headers[FAKE_SIGNATURE_HEADER] ?? "", "hex");
    const expected = Buffer.from(this.signBody(rawBody), "hex");
    if (signature.length !== expected.length || !timingSafeEqual(signature, expected)) {
      throw new UnauthorizedException("Invalid webhook signature");
    }

    let body: Record<string, unknown>;
    try {
      body = JSON.parse(rawBody.toString("utf8")) as Record<string, unknown>;
    } catch {
      throw new BadRequestException("Webhook body must be JSON");
    }
    const periodEnd = new Date(String(body.currentPeriodEnd));
    if (
      typeof body.id !== "string" ||
      typeof body.customerId !== "string" ||
      typeof body.subscriptionId !== "string" ||
      typeof body.userId !== "string" ||
      !eventTypes.includes(body.type as BillingEventType) ||
      !statuses.includes(body.status as SubscriptionStatus) ||
      !intervals.includes(body.interval as BillingInterval) ||
      Number.isNaN(periodEnd.getTime())
    ) {
      throw new BadRequestException("Webhook event is not valid");
    }
    return {
      id: body.id,
      type: body.type as BillingEventType,
      customerId: body.customerId,
      subscriptionId: body.subscriptionId,
      userId: body.userId,
      status: body.status as SubscriptionStatus,
      interval: body.interval as BillingInterval,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: body.cancelAtPeriodEnd === true,
    };
  }
}
