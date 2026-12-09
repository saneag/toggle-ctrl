import { planForSubscription } from "./subscription-plan.js";

const now = new Date("2027-01-15T12:00:00Z");
const day = 24 * 60 * 60 * 1000;
const ending = (offsetDays: number) => new Date(now.getTime() + offsetDays * day);

describe("planForSubscription", () => {
  it("gives Pro to active and trialing subscriptions", () => {
    expect(planForSubscription({ status: "ACTIVE", currentPeriodEnd: ending(10) }, now)).toBe(
      "PRO",
    );
    expect(planForSubscription({ status: "TRIALING", currentPeriodEnd: ending(10) }, now)).toBe(
      "PRO",
    );
  });

  it("keeps Pro for 7 days after a past-due period end", () => {
    expect(planForSubscription({ status: "PAST_DUE", currentPeriodEnd: ending(-6) }, now)).toBe(
      "PRO",
    );
    expect(planForSubscription({ status: "PAST_DUE", currentPeriodEnd: ending(-8) }, now)).toBe(
      "FREE",
    );
  });

  it("keeps Pro for a canceled subscription until the period ends", () => {
    expect(planForSubscription({ status: "CANCELED", currentPeriodEnd: ending(3) }, now)).toBe(
      "PRO",
    );
    expect(planForSubscription({ status: "CANCELED", currentPeriodEnd: ending(-1) }, now)).toBe(
      "FREE",
    );
  });

  it("gives Free to expired subscriptions and users without one", () => {
    expect(planForSubscription({ status: "EXPIRED", currentPeriodEnd: ending(10) }, now)).toBe(
      "FREE",
    );
    expect(planForSubscription(null, now)).toBe("FREE");
  });
});
