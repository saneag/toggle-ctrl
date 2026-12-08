import type { PrismaService } from "../prisma/prisma.service.js";
import { RulesCacheService, rulesCacheTtlMs } from "./rules-cache.service.js";

function makeCache() {
  const findEnvironment = vi
    .fn()
    .mockResolvedValue({ publicId: "Dev3kP9xQ2aL", name: "Production", rulesVersion: 4 });
  const findStates = vi.fn().mockResolvedValue([
    {
      enabled: true,
      targeting: null,
      featureToggle: { id: "toggle-1", name: "new-checkout" },
    },
  ]);
  const prisma = {
    environment: { findUniqueOrThrow: findEnvironment },
    featureToggleEnvironmentState: { findMany: findStates },
  } as unknown as PrismaService;
  return { cache: new RulesCacheService(prisma), findEnvironment };
}

describe("RulesCacheService", () => {
  afterEach(() => vi.useRealTimers());

  it("loads the rules once and serves them from memory", async () => {
    const { cache, findEnvironment } = makeCache();

    const entry = await cache.get("env-1");
    await cache.get("env-1");

    expect(entry).toMatchObject({
      environment: { id: "Dev3kP9xQ2aL", name: "Production" },
      version: 4,
      toggles: [{ id: "toggle-1", name: "new-checkout", enabled: true, targeting: null }],
    });
    expect(findEnvironment).toHaveBeenCalledTimes(1);
  });

  it("reloads after invalidate", async () => {
    const { cache, findEnvironment } = makeCache();

    await cache.get("env-1");
    cache.invalidate(["env-1"]);
    await cache.get("env-1");

    expect(findEnvironment).toHaveBeenCalledTimes(2);
  });

  it("reloads after the safety-net expiry", async () => {
    vi.useFakeTimers();
    const { cache, findEnvironment } = makeCache();

    await cache.get("env-1");
    vi.advanceTimersByTime(rulesCacheTtlMs + 1);
    await cache.get("env-1");

    expect(findEnvironment).toHaveBeenCalledTimes(2);
  });
});
