import type { PrismaService } from "../prisma/prisma.service.js";
import type { Clock } from "./clock.js";
import { UsageService, maxPendingCounters } from "./usage.service.js";

const key = { id: "key-1", environmentId: "env-1", organizationId: "org-1" };

function makeService() {
  const clock = { current: Date.UTC(2026, 11, 20, 12) };
  const upsert = vi.fn().mockResolvedValue({});
  const updateMany = vi.fn().mockResolvedValue({ count: 1 });
  const findMany = vi.fn().mockResolvedValue([{ id: "key-1" }]);
  const tx = { sdkKey: { findMany, updateMany }, sdkUsageDaily: { upsert } };
  const aggregate = vi.fn().mockResolvedValue({ _sum: { requests: 10 } });
  const prisma = {
    $transaction: vi.fn((callback: (client: typeof tx) => Promise<void>) => callback(tx)),
    sdkUsageDaily: { aggregate, deleteMany: vi.fn() },
  } as unknown as PrismaService;
  const service = new UsageService(prisma, { now: () => clock.current } as Clock);
  return { service, prisma, upsert, updateMany, findMany, aggregate, clock };
}

describe("UsageService", () => {
  it("adds up counters per key and day and writes increments on flush", async () => {
    const { service, upsert, updateMany } = makeService();
    service.record(key, "counted");
    service.record(key, "counted");
    service.record(key, "rateLimited");
    service.record(key, "rejected");

    await service.flush();

    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert.mock.calls[0]![0]).toMatchObject({
      create: { organizationId: "org-1", requests: 2, rateLimited: 1, rejected: 1 },
      update: {
        requests: { increment: 2 },
        rateLimited: { increment: 1 },
        rejected: { increment: 1 },
      },
    });
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { lastUsedAt: expect.any(Date) } }),
    );
  });

  it("keeps the counters when a flush fails and writes them on the next flush", async () => {
    const { service, prisma, upsert } = makeService();
    service.record(key, "counted");
    vi.mocked(prisma.$transaction).mockRejectedValueOnce(new Error("db down"));
    await service.flush();
    expect(upsert).not.toHaveBeenCalled();

    service.record(key, "counted");
    await service.flush();
    expect(upsert.mock.calls[0]![0]).toMatchObject({ create: { requests: 2 } });
  });

  it("skips counters for keys that no longer exist", async () => {
    const { service, findMany, upsert } = makeService();
    findMany.mockResolvedValue([]);
    service.record(key, "counted");
    await service.flush();
    expect(upsert).not.toHaveBeenCalled();
  });

  it("splits counters by UTC day", async () => {
    const { service, upsert, clock } = makeService();
    service.record(key, "counted");
    clock.current = Date.UTC(2026, 11, 21, 0, 0, 1);
    service.record(key, "counted");
    await service.flush();
    expect(upsert).toHaveBeenCalledTimes(2);
  });

  it("drops new counters once the pending limit is reached", async () => {
    const { service, findMany } = makeService();
    for (let index = 0; index < maxPendingCounters + 5; index += 1) {
      service.record({ ...key, id: `key-${index}` }, "counted");
    }
    await service.flush();
    expect(findMany.mock.calls[0]![0].where.id.in).toHaveLength(maxPendingCounters);
  });

  it("adds unflushed requests to the stored month total", async () => {
    const { service } = makeService();
    service.record(key, "counted");
    service.record(key, "rateLimited");
    await expect(service.monthToDate("org-1")).resolves.toBe(11);
  });
});
