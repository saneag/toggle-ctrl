import { ServiceUnavailableException } from "@nestjs/common";

import { HealthController } from "./health.controller.js";

describe("HealthController", () => {
  afterEach(() => vi.useRealTimers());

  it("reports the process as live", () => {
    const controller = new HealthController({} as never);

    expect(controller.live()).toEqual({ status: "ok" });
  });

  it("reports ready when the database answers", async () => {
    const prisma = { $queryRaw: vi.fn().mockResolvedValue([{ "?column?": 1 }]) };
    const controller = new HealthController(prisma as never);

    await expect(controller.ready()).resolves.toEqual({ status: "ok" });
  });

  it("fails when the database query throws", async () => {
    const prisma = { $queryRaw: vi.fn().mockRejectedValue(new Error("down")) };
    const controller = new HealthController(prisma as never);

    await expect(controller.ready()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it("fails when the database takes longer than one second", async () => {
    vi.useFakeTimers();
    const prisma = { $queryRaw: vi.fn().mockReturnValue(new Promise(() => undefined)) };
    const controller = new HealthController(prisma as never);

    const result = controller.ready();
    const assertion = expect(result).rejects.toBeInstanceOf(ServiceUnavailableException);
    await vi.advanceTimersByTimeAsync(1000);

    await assertion;
  });
});
