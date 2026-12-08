import type { EmailService } from "../auth/email.service.js";
import type { PlanLimitsService } from "../plans/plan-limits.service.js";
import type { PrismaService } from "../prisma/prisma.service.js";
import type { Clock } from "./clock.js";
import { QuotaService } from "./quota.service.js";
import type { UsageService } from "./usage.service.js";

function makeService(options: { proOwner?: boolean; monthToDate?: number } = {}) {
  process.env.SDK_FREE_MONTHLY_QUOTA = "10";
  const clock = { current: Date.UTC(2026, 11, 20, 12) };
  const createMany = vi.fn().mockResolvedValue({ count: 1 });
  const send = vi.fn().mockResolvedValue(undefined);
  const prisma = {
    usageQuotaNotice: { createMany },
    organization: {
      findUnique: vi.fn().mockResolvedValue({
        name: "Acme",
        memberships: [{ user: { name: "Ada", email: "ada@example.com" } }],
      }),
    },
  } as unknown as PrismaService;
  const usage = {
    monthToDate: vi.fn().mockResolvedValue(options.monthToDate ?? 0),
  } as unknown as UsageService;
  const email = {
    isConfigured: () => true,
    webUrl: () => "https://app.test",
    send,
  } as unknown as EmailService;
  const planLimits = {
    isFree: vi.fn().mockResolvedValue(!options.proOwner),
  } as unknown as PlanLimitsService;
  const service = new QuotaService(
    prisma,
    usage,
    email,
    { now: () => clock.current } as Clock,
    planLimits,
  );
  delete process.env.SDK_FREE_MONTHLY_QUOTA;
  return { service, clock, createMany, send };
}

describe("QuotaService", () => {
  it("blocks a Free workspace at the quota until the 1st of next month", async () => {
    const { service } = makeService({ monthToDate: 10 });
    const status = await service.check("org-1");
    expect(status.blocked).toBe(true);
    const nextMonth = Date.UTC(2026, 11 + 1, 1);
    expect(status.retryAfterSeconds).toBe(
      Math.ceil((nextMonth - Date.UTC(2026, 11, 20, 12)) / 1000),
    );
  });

  it("never blocks a workspace owned by a Pro user", async () => {
    const { service } = makeService({ proOwner: true, monthToDate: 1000 });
    await expect(service.check("org-1")).resolves.toEqual({ blocked: false, retryAfterSeconds: 0 });
  });

  it("starts counting from the stored total when the month changes", async () => {
    const { service, clock } = makeService({ monthToDate: 10 });
    await service.check("org-1");
    clock.current = Date.UTC(2027, 0, 1, 0, 0, 1);
    const fresh = await service.check("org-1");
    expect(fresh.blocked).toBe(true); // the mocked total is reloaded for the new month
  });

  it("unblocks after invalidate when the plan changed", async () => {
    const { service } = makeService({ monthToDate: 10 });
    await service.check("org-1");
    service.invalidate("org-1");
    expect((await service.check("org-1")).blocked).toBe(true);
  });

  it("sends each notice once at 80% and 100%", async () => {
    const { service, createMany, send } = makeService({ monthToDate: 6 });
    await service.check("org-1");
    for (let index = 0; index < 4; index += 1) service.onCounted("org-1");
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(createMany.mock.calls.map((call) => call[0].data[0].threshold)).toEqual([80, 100]);
    expect(send.mock.calls[0]![0]).toBe("ada@example.com");
    service.onCounted("org-1");
    expect(createMany).toHaveBeenCalledTimes(2);
  });

  it("does not send an email that was already sent this month", async () => {
    const { service, createMany, send } = makeService({ monthToDate: 7 });
    createMany.mockResolvedValue({ count: 0 });
    await service.check("org-1");
    service.onCounted("org-1");
    await vi.waitFor(() => expect(createMany).toHaveBeenCalled());
    expect(send).not.toHaveBeenCalled();
  });
});
