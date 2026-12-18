import type { EmailService } from "../auth/email.service.js";
import type { PrismaService } from "../prisma/prisma.service.js";
import type { QuotaService } from "../usage/quota.service.js";
import { BillingService } from "./billing.service.js";
import { FAKE_SIGNATURE_HEADER, FakeBillingProvider } from "./fake-billing-provider.js";

const provider = new FakeBillingProvider("http://api.test", "secret");
const pastDate = new Date("2020-01-01T00:00:00Z");

function makeService(user: object | null, options: { duplicate?: boolean } = {}) {
  const tx = {
    billingEvent: {
      create: options.duplicate
        ? vi.fn().mockRejectedValue(Object.assign(new Error("dup"), { code: "P2002" }))
        : vi.fn(),
    },
    user: { findUnique: vi.fn().mockResolvedValue({ id: "user-1" }) },
    subscription: { upsert: vi.fn() },
  };
  const prisma = {
    $transaction: vi.fn((run: (client: typeof tx) => unknown) => run(tx)),
    user: {
      findUnique: vi.fn().mockResolvedValue(user),
      findUniqueOrThrow: vi.fn().mockResolvedValue(user),
      update: vi.fn(),
    },
    organization: { findMany: vi.fn().mockResolvedValue([{ id: "org-1" }]) },
  } as unknown as PrismaService;
  const email = {
    isConfigured: () => true,
    webUrl: () => "http://app.test",
    send: vi.fn(),
  } as unknown as EmailService;
  const quota = { invalidate: vi.fn() } as unknown as QuotaService;
  return { service: new BillingService(prisma, email, quota, provider), prisma, email, quota, tx };
}

function webhook(id: string) {
  const body = Buffer.from(
    JSON.stringify({
      id,
      type: "subscription.created",
      customerId: "cus_1",
      subscriptionId: "sub_1",
      userId: "user-1",
      status: "ACTIVE",
      interval: "MONTH",
      currentPeriodEnd: "2099-01-01T00:00:00Z",
    }),
  );
  return { body, headers: { [FAKE_SIGNATURE_HEADER]: provider.signBody(body) } };
}

describe("BillingService.handleWebhook", () => {
  it("ignores an event that was already stored", async () => {
    const { service, tx, prisma } = makeService(null, { duplicate: true });
    const { body, headers } = webhook("evt_1");
    await expect(service.handleWebhook("fake", body, headers)).resolves.toEqual({
      duplicate: true,
    });
    expect(tx.subscription.upsert).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.user.findUnique).toHaveBeenCalled();
  });

  it("stores nothing when the signature is wrong", async () => {
    const { service, prisma } = makeService(null);
    const { body } = webhook("evt_1");
    await expect(
      service.handleWebhook("fake", body, { [FAKE_SIGNATURE_HEADER]: "00" }),
    ).rejects.toMatchObject({ status: 401 });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe("BillingService.syncPlan", () => {
  it("never changes a manually set plan", async () => {
    const { service, prisma } = makeService({
      plan: "PRO",
      planSource: "MANUAL",
      subscription: null,
    });
    await service.syncPlan("user-1");
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("downgrades an expired subscription, resets the quota cache, and sends the Pro ended email", async () => {
    const { service, prisma, quota, email } = makeService({
      name: "Ada",
      email: "ada@example.com",
      plan: "PRO",
      planSource: "SUBSCRIPTION",
      subscription: { status: "CANCELED", currentPeriodEnd: pastDate },
    });
    await service.syncPlan("user-1");
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { plan: "FREE", planSource: "DEFAULT" },
    });
    expect(quota.invalidate).toHaveBeenCalledWith("org-1");
    expect(email.send).toHaveBeenCalledWith("ada@example.com", expect.anything());
  });
});

describe("BillingService.createCheckout", () => {
  it("rejects users who already have an active subscription", async () => {
    const { service } = makeService({
      id: "user-1",
      email: "a@b.c",
      planSource: "SUBSCRIPTION",
      subscription: { status: "ACTIVE" },
    });
    await expect(service.createCheckout("user-1", "MONTH")).rejects.toMatchObject({ status: 409 });
  });
});

describe("BillingService.completeFakeCheckout", () => {
  it.each([
    "http://app.test.evil.example/settings/plan",
    "http://app.test@evil.example/settings/plan",
    "http://app.test/settings/plan?checkout=cancel",
    "not a url",
  ])("rejects the success URL %s", async (successUrl) => {
    const { service } = makeService({ id: "user-1" });
    await expect(service.completeFakeCheckout("user-1", "MONTH", successUrl)).rejects.toMatchObject(
      { status: 400 },
    );
  });
});
