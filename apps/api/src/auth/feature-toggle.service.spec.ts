import { ForbiddenException } from "@nestjs/common";

import type { PlanLimitsService } from "../plans/plan-limits.service.js";
import type { PrismaService } from "../prisma/prisma.service.js";
import type { RulesCacheService } from "../sdk/rules-cache.service.js";
import { FeatureToggleService } from "./feature-toggle.service.js";
import type { SessionUser } from "./types/session-user.js";

const user: SessionUser = {
  id: "user-1",
  name: "Taylor User",
  email: "taylor@example.com",
  plan: "FREE",
  isSuperAdmin: false,
  sessionId: "session-1",
  csrfHash: "hash",
};

const orgId = "00000000-0000-4000-8000-000000000001";
const devId = "00000000-0000-4000-8000-0000000000d1";
const prodId = "00000000-0000-4000-8000-0000000000d2";
const environments = [
  { id: devId, name: "Development", position: 0, isProtected: false },
  { id: prodId, name: "Production", position: 1, isProtected: true },
];

function makeService(role = "ADMIN", states = { dev: false, prod: false }) {
  const toggle = {
    id: "toggle-1",
    organizationId: orgId,
    name: "checkout-flow",
    description: "Controls checkout",
    createdAt: new Date("2026-10-24T10:00:00.000Z"),
    updatedAt: new Date("2026-10-24T10:00:00.000Z"),
    createdBy: { name: user.name },
    updatedBy: { name: user.name },
    archivedBy: null,
    environmentStates: [
      { environmentId: devId, enabled: states.dev, targeting: null },
      { environmentId: prodId, enabled: states.prod, targeting: null },
    ],
  };
  const createToggle = vi.fn().mockResolvedValue({ id: toggle.id });
  const createStates = vi.fn().mockResolvedValue({ count: 2 });
  const updateEnvironment = vi.fn().mockResolvedValue({});
  const updateManyEnvironments = vi.fn().mockResolvedValue({ count: 1 });
  const upsertState = vi.fn().mockResolvedValue({});
  const createEvent = vi.fn().mockResolvedValue({});
  const transaction = {
    $queryRaw: vi.fn().mockResolvedValue([]),
    environment: {
      findMany: vi.fn().mockResolvedValue(environments),
      update: updateEnvironment,
      updateMany: updateManyEnvironments,
    },
    featureToggle: {
      create: createToggle,
      findUniqueOrThrow: vi.fn().mockResolvedValue(toggle),
      update: vi.fn().mockResolvedValue(toggle),
    },
    featureToggleEnvironmentState: {
      createMany: createStates,
      upsert: upsertState,
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    featureToggleAuditEvent: { create: createEvent },
  };
  const prisma = {
    user: { findUnique: vi.fn().mockResolvedValue({ isSuperAdmin: false }) },
    membership: { findUnique: vi.fn().mockResolvedValue({ role }) },
    $transaction: vi.fn((callback: (tx: typeof transaction) => unknown) => callback(transaction)),
    environment: { findMany: vi.fn().mockResolvedValue(environments) },
    featureToggle: {
      count: vi.fn().mockResolvedValue(1),
      findMany: vi.fn().mockResolvedValue([toggle]),
      findFirst: vi.fn().mockResolvedValue(toggle),
    },
    featureToggleEnvironmentState: { findMany: vi.fn().mockResolvedValue([]) },
    featureToggleSdkKey: { findUnique: vi.fn().mockResolvedValue({ key: "tc_live_valid-key" }) },
  } as unknown as PrismaService;
  const rulesCache = { invalidate: vi.fn() } as unknown as RulesCacheService;
  return {
    service: new FeatureToggleService(prisma, rulesCache, {
      assertWritable: vi.fn().mockResolvedValue(undefined),
    } as unknown as PlanLimitsService),
    prisma,
    createStates,
    createEvent,
    updateEnvironment,
    updateManyEnvironments,
    upsertState,
  };
}

describe("FeatureToggleService", () => {
  it("creates a toggle off in every environment and records the creator", async () => {
    const { service, createStates, createEvent, updateManyEnvironments } = makeService();

    const result = await service.create(user, orgId, {
      name: "checkout-flow",
      description: "Controls checkout",
    });

    expect(createStates).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ environmentId: devId, enabled: false }),
        expect.objectContaining({ environmentId: prodId, enabled: false }),
      ],
    });
    expect(updateManyEnvironments).toHaveBeenCalledWith({
      where: { organizationId: orgId },
      data: { rulesVersion: { increment: 1 } },
    });
    expect(createEvent).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: "CREATE", actorId: user.id }),
    });
    expect(result).toMatchObject({ name: "checkout-flow", environmentId: prodId });
  });

  it("turns a new toggle on in selected environments and bumps the rules version", async () => {
    const { service, createStates, updateManyEnvironments } = makeService();

    await service.create(user, orgId, { name: "new-checkout", enabledIn: [devId] });

    expect(createStates).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ environmentId: devId, enabled: true }),
        expect.objectContaining({ environmentId: prodId, enabled: false }),
      ],
    });
    expect(updateManyEnvironments).toHaveBeenCalledWith({
      where: { organizationId: orgId },
      data: { rulesVersion: { increment: 1 } },
    });
  });

  it("only lets admins create a toggle that starts on in a protected environment", async () => {
    const manager = makeService("MANAGER");
    await expect(
      manager.service.create(user, orgId, { name: "new-checkout", enabledIn: [prodId] }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const admin = makeService("ADMIN");
    await expect(
      admin.service.create(user, orgId, { name: "new-checkout", enabledIn: [prodId] }),
    ).resolves.toBeDefined();
  });

  it("rejects names that are not lowercase kebab-case", async () => {
    const { service } = makeService();

    await expect(service.create(user, orgId, { name: "Checkout Flow" })).rejects.toThrow(
      "Use lowercase letters and numbers, separated by hyphens, like test-feature-toggle",
    );
  });

  it("denies viewers permission to create toggles", async () => {
    const { service } = makeService("VIEWER");

    await expect(service.create(user, orgId, { name: "checkout-flow" })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("changes state in one environment, audits it, and bumps that rules version", async () => {
    const { service, upsertState, updateEnvironment, createEvent } = makeService("MANAGER");

    await service.updateEnvironmentState(user, orgId, "toggle-1", devId, { enabled: true });

    expect(upsertState).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ environmentId: devId, enabled: true }),
      }),
    );
    expect(updateEnvironment).toHaveBeenCalledWith({
      where: { id: devId },
      data: { rulesVersion: { increment: 1 } },
    });
    expect(createEvent).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: "TOGGLE",
        environmentId: devId,
        afterState: expect.objectContaining({ enabled: true }),
      }),
    });
  });

  it("does not bump the rules version when nothing changes", async () => {
    const { service, updateEnvironment } = makeService("ADMIN");

    await service.updateEnvironmentState(user, orgId, "toggle-1", devId, { enabled: false });

    expect(updateEnvironment).not.toHaveBeenCalled();
  });

  it("blocks managers in protected environments and viewers everywhere", async () => {
    const manager = makeService("MANAGER");
    await expect(
      manager.service.updateEnvironmentState(user, orgId, "toggle-1", prodId, { enabled: true }),
    ).rejects.toThrow("Only admins can change Production");

    const viewer = makeService("VIEWER");
    await expect(
      viewer.service.updateEnvironmentState(user, orgId, "toggle-1", devId, { enabled: true }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("blocks managers from deleting a toggle that is on in a protected environment", async () => {
    const blocked = makeService("MANAGER", { dev: false, prod: true });
    vi.mocked(blocked.prisma.environment.findMany).mockResolvedValue([{ id: prodId }] as never);
    await expect(blocked.service.delete(user, orgId, "toggle-1")).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("lists toggles for one environment with a state summary for all", async () => {
    const { service, prisma } = makeService("ADMIN", { dev: true, prod: false });

    const page = await service.list(user.id, orgId, 1, devId);

    expect(prisma.featureToggle.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { organizationId: orgId, archivedAt: null } }),
    );
    expect(page.toggles[0]).toMatchObject({
      environmentId: devId,
      enabled: true,
      states: [
        { environmentId: devId, enabled: true, hasTargeting: false },
        { environmentId: prodId, enabled: false, hasTargeting: false },
      ],
    });
  });

  it("filters the list by search, state, and targeting in the selected environment", async () => {
    const { service, prisma } = makeService();

    await service.list(user.id, orgId, 1, devId, {
      search: " Check ",
      state: "on",
      targeted: "true",
    });

    expect(prisma.featureToggle.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { name: { contains: "Check", mode: "insensitive" } },
            { description: { contains: "Check", mode: "insensitive" } },
          ],
          environmentStates: {
            some: expect.objectContaining({ environmentId: devId, enabled: true }),
          },
        }),
      }),
    );
    await expect(service.list(user.id, orgId, 1, devId, { state: "maybe" })).rejects.toThrow(
      "State must be on or off",
    );
  });

  it("requires the workspace SDK key and reads the Production environment", async () => {
    const { service, prisma } = makeService();

    const result = await service.listPublic(orgId, "tc_live_valid-key");

    expect(prisma.featureToggleEnvironmentState.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { environmentId: prodId, featureToggle: { archivedAt: null } },
      }),
    );
    expect(result).toEqual({ toggles: [] });
    await expect(service.listPublic(orgId, "incorrect-key")).rejects.toThrow(
      "A valid workspace SDK key is required",
    );
  });
});
