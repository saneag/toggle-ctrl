import request from "supertest";

import { BillingService } from "../../../apps/api/src/billing/billing.service.js";
import {
  FAKE_SIGNATURE_HEADER,
  FakeBillingProvider,
} from "../../../apps/api/src/billing/fake-billing-provider.js";
import { PrismaService } from "../../../apps/api/src/prisma/prisma.service.js";
import type { TestClient, TestContext } from "./support/e2e.types.js";
import { api, createTestApp, setPlan, signUp } from "./support/test-app.js";

const fake = new FakeBillingProvider("http://api.test", "fake-webhook-secret");
const runId = Date.now();
const day = 24 * 60 * 60 * 1000;
let eventCounter = 0;

type EventOptions = {
  id?: string;
  type?: string;
  status?: string;
  periodEndDays?: number;
  cancelAtPeriodEnd?: boolean;
};

describe("Billing", () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestApp();
  });
  afterAll(() => context.app.close());

  function sendWebhook(client: TestClient, options: EventOptions = {}, signature?: string) {
    eventCounter += 1;
    const body = JSON.stringify({
      id: options.id ?? `evt_${runId}_${eventCounter}_${client.userId}`,
      type: options.type ?? "subscription.created",
      customerId: `cus_${client.userId}`,
      subscriptionId: `sub_${client.userId}`,
      userId: client.userId,
      status: options.status ?? "ACTIVE",
      interval: "MONTH",
      currentPeriodEnd: new Date(Date.now() + (options.periodEndDays ?? 30) * day).toISOString(),
      cancelAtPeriodEnd: options.cancelAtPeriodEnd ?? false,
    });
    return request(context.app.getHttpServer())
      .post("/api/billing/webhooks/fake")
      .set("Content-Type", "application/json")
      .set(FAKE_SIGNATURE_HEADER, signature ?? fake.signBody(body))
      .send(body);
  }

  async function planOf(client: TestClient) {
    const user = await context.app
      .get(PrismaService)
      .user.findUniqueOrThrow({ where: { id: client.userId } });
    return { plan: user.plan, planSource: user.planSource };
  }

  it("requires a session for the subscription route", async () => {
    await request(context.app.getHttpServer()).get("/api/billing/subscription").expect(401);
  });

  it("starts checkout, rejects an unknown interval, and upgrades through the webhook", async () => {
    const client = await signUp(context);
    await api(client, "post", "/billing/checkout").send({ interval: "weekly" }).expect(400);
    const checkout = await api(client, "post", "/billing/checkout")
      .send({ interval: "year" })
      .expect(200);
    expect(checkout.body.url).toContain("/api/billing/fake/checkout");

    expect((await sendWebhook(client).expect(200)).body).toEqual({ duplicate: false });
    expect(await planOf(client)).toEqual({ plan: "PRO", planSource: "SUBSCRIPTION" });

    const view = await api(client, "get", "/billing/subscription").expect(200);
    expect(view.body).toMatchObject({ plan: "PRO", status: "ACTIVE", interval: "MONTH" });
    await api(client, "post", "/billing/checkout").send({ interval: "month" }).expect(409);
    await api(client, "post", "/billing/portal").expect(200);
  });

  it("lifts the Free limits after the upgrade", async () => {
    const client = await signUp(context, { organizationName: "First" });
    await api(client, "post", "/organizations").send({ name: "Second" }).expect(402);
    await sendWebhook(client).expect(200);
    await api(client, "post", "/organizations").send({ name: "Second" }).expect(201);
  });

  it("keeps Pro after a cancel until the period ends, then downgrades", async () => {
    const client = await signUp(context);
    await sendWebhook(client).expect(200);
    await sendWebhook(client, {
      type: "subscription.canceled",
      status: "CANCELED",
      periodEndDays: 5,
      cancelAtPeriodEnd: true,
    }).expect(200);
    expect(await planOf(client)).toMatchObject({ plan: "PRO" });
    expect(context.emails.some((mail) => mail.to === client.email)).toBe(true);

    await sendWebhook(client, {
      type: "subscription.canceled",
      status: "CANCELED",
      periodEndDays: -1,
    }).expect(200);
    expect(await planOf(client)).toEqual({ plan: "FREE", planSource: "DEFAULT" });
  });

  it("keeps Pro during the past-due grace and downgrades after it", async () => {
    const client = await signUp(context);
    await sendWebhook(client).expect(200);
    await sendWebhook(client, {
      type: "payment.failed",
      status: "PAST_DUE",
      periodEndDays: -3,
    }).expect(200);
    expect(await planOf(client)).toMatchObject({ plan: "PRO" });
    expect(context.emails.some((mail) => mail.subject.includes("payment failed"))).toBe(true);

    await sendWebhook(client, {
      type: "payment.failed",
      status: "PAST_DUE",
      periodEndDays: -8,
    }).expect(200);
    expect(await planOf(client)).toMatchObject({ plan: "FREE" });
  });

  it("downgrades an expired subscription", async () => {
    const client = await signUp(context);
    await sendWebhook(client).expect(200);
    await sendWebhook(client, { type: "subscription.updated", status: "EXPIRED" }).expect(200);
    expect(await planOf(client)).toMatchObject({ plan: "FREE" });
  });

  it("downgrades through the daily job when the webhook never arrives", async () => {
    const client = await signUp(context);
    await sendWebhook(client, {
      type: "subscription.canceled",
      status: "CANCELED",
      periodEndDays: 5,
    }).expect(200);
    const prisma = context.app.get(PrismaService);
    await prisma.subscription.update({
      where: { userId: client.userId },
      data: { currentPeriodEnd: new Date(Date.now() - day) },
    });
    expect(await planOf(client)).toMatchObject({ plan: "PRO" });

    await context.app.get(BillingService).syncDue();
    expect(await planOf(client)).toMatchObject({ plan: "FREE" });
  });

  it("ignores a duplicate event", async () => {
    const duplicateId = `evt_duplicate_${runId}`;
    const client = await signUp(context);
    await sendWebhook(client, { id: duplicateId }).expect(200);
    const second = await sendWebhook(client, { id: duplicateId, status: "EXPIRED" }).expect(200);
    expect(second.body).toEqual({ duplicate: true });
    expect(await planOf(client)).toMatchObject({ plan: "PRO" });
    const stored = await context.app
      .get(PrismaService)
      .billingEvent.count({ where: { providerEventId: duplicateId } });
    expect(stored).toBe(1);
  });

  it("rejects a bad signature and stores nothing", async () => {
    const badId = `evt_bad_${runId}`;
    const client = await signUp(context);
    await sendWebhook(client, { id: badId }, "00").expect(401);
    const stored = await context.app
      .get(PrismaService)
      .billingEvent.count({ where: { providerEventId: badId } });
    expect(stored).toBe(0);
    expect(await planOf(client)).toMatchObject({ plan: "FREE" });
  });

  it("does not touch a plan set by an administrator", async () => {
    const client = await signUp(context);
    await setPlan(context, client, "PRO");
    await api(client, "post", "/billing/checkout").send({ interval: "month" }).expect(409);
    await sendWebhook(client, { type: "subscription.updated", status: "EXPIRED" }).expect(200);
    expect(await planOf(client)).toEqual({ plan: "PRO", planSource: "MANUAL" });
  });
});
