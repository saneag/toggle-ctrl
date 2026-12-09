import { FAKE_SIGNATURE_HEADER, FakeBillingProvider } from "./fake-billing-provider.js";

const provider = new FakeBillingProvider("http://api.test", "secret");
const event = {
  id: "evt_1",
  type: "subscription.created",
  customerId: "cus_1",
  subscriptionId: "sub_1",
  userId: "user-1",
  status: "ACTIVE",
  interval: "MONTH",
  currentPeriodEnd: "2027-02-01T00:00:00.000Z",
  cancelAtPeriodEnd: false,
};

function signed(body: object) {
  const raw = Buffer.from(JSON.stringify(body));
  return { raw, headers: { [FAKE_SIGNATURE_HEADER]: provider.signBody(raw) } };
}

describe("FakeBillingProvider", () => {
  it("normalizes a correctly signed event", async () => {
    const { raw, headers } = signed(event);
    await expect(provider.parseWebhook(raw, headers)).resolves.toMatchObject({
      id: "evt_1",
      status: "ACTIVE",
      currentPeriodEnd: new Date("2027-02-01T00:00:00.000Z"),
    });
  });

  it("rejects a wrong or missing signature", async () => {
    const { raw } = signed(event);
    await expect(provider.parseWebhook(raw, { [FAKE_SIGNATURE_HEADER]: "00" })).rejects.toThrow(
      "Invalid webhook signature",
    );
    await expect(provider.parseWebhook(raw, {})).rejects.toThrow("Invalid webhook signature");
  });

  it("rejects unknown event types", async () => {
    const { raw, headers } = signed({ ...event, type: "nope" });
    await expect(provider.parseWebhook(raw, headers)).rejects.toThrow("not valid");
  });

  it("builds a checkout URL and returns to the app from the portal", async () => {
    const checkout = await provider.createCheckout({
      userId: "user-1",
      email: "a@b.c",
      interval: "YEAR",
      successUrl: "http://app.test/settings/plan?checkout=success",
      cancelUrl: "http://app.test/settings/plan",
    });
    expect(checkout.url).toContain("/api/billing/fake/checkout?");
    expect(checkout.url).toContain("interval=YEAR");
    await expect(
      provider.createPortalSession({ customerId: "c", returnUrl: "http://app.test/x" }),
    ).resolves.toEqual({ url: "http://app.test/x" });
  });
});
