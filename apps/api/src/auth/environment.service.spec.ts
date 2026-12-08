import { BadRequestException, ForbiddenException } from "@nestjs/common";

import type { PlanLimitsService } from "../plans/plan-limits.service.js";
import type { PrismaService } from "../prisma/prisma.service.js";
import type { RulesCacheService } from "../sdk/rules-cache.service.js";
import { EnvironmentService } from "./environment.service.js";

const orgId = "00000000-0000-4000-8000-000000000001";
const envA = "00000000-0000-4000-8000-0000000000a1";
const envB = "00000000-0000-4000-8000-0000000000a2";

function makeService(role = "ADMIN", environmentCount = 2) {
  const createdEnvironment = { id: "env-new", name: "Staging" };
  const createMany = vi.fn().mockResolvedValue({ count: 2 });
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([]),
    environment: {
      aggregate: vi.fn().mockResolvedValue({ _max: { position: 1 } }),
      create: vi.fn().mockResolvedValue(createdEnvironment),
      count: vi.fn().mockResolvedValue(environmentCount),
      delete: vi.fn().mockResolvedValue({}),
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockResolvedValue({}),
    },
    featureToggle: { findMany: vi.fn().mockResolvedValue([{ id: "t1" }, { id: "t2" }]) },
    featureToggleEnvironmentState: { createMany },
    sdkKey: {
      create: vi.fn().mockResolvedValue({}),
      findMany: vi.fn().mockResolvedValue([{ keyId: "abcDEF123456", type: "CLIENT" }]),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    sdkKeyAuditEvent: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
  };
  const prisma = {
    user: { findUnique: vi.fn().mockResolvedValue({ isSuperAdmin: false }) },
    membership: { findUnique: vi.fn().mockResolvedValue({ role }) },
    environment: {
      findFirst: vi.fn().mockResolvedValue({ id: envA, name: "Development" }),
      findMany: vi.fn().mockResolvedValue([{ id: envA }, { id: envB }]),
      update: vi.fn().mockResolvedValue({}),
    },
    $transaction: vi.fn((arg: unknown) =>
      typeof arg === "function" ? (arg as (t: typeof tx) => unknown)(tx) : Promise.all(arg as []),
    ),
  } as unknown as PrismaService;
  const planLimits = {
    assertCanCreate: vi.fn().mockResolvedValue(undefined),
    assertWritable: vi.fn().mockResolvedValue(undefined),
  };
  return {
    service: new EnvironmentService(
      prisma,
      { invalidate: vi.fn() } as unknown as RulesCacheService,
      planLimits as unknown as PlanLimitsService,
    ),
    tx,
    createMany,
    planLimits,
  };
}

describe("EnvironmentService", () => {
  it("does not create an environment when the plan limit is reached", async () => {
    const { service, planLimits, tx } = makeService();
    planLimits.assertCanCreate.mockRejectedValue(new Error("limit"));

    await expect(service.create("user-1", orgId, { name: "Staging" })).rejects.toThrow("limit");
    expect(tx.environment.create).not.toHaveBeenCalled();
  });

  it("creates an off state for every existing toggle in a new environment", async () => {
    const { service, createMany } = makeService();

    await service.create("user-1", orgId, { name: " Staging " });

    expect(createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          featureToggleId: "t1",
          environmentId: "env-new",
          enabled: false,
        }),
        expect.objectContaining({
          featureToggleId: "t2",
          environmentId: "env-new",
          enabled: false,
        }),
      ],
    });
  });

  it("creates a client key for a new environment", async () => {
    const { service, tx } = makeService();

    await service.create("user-1", orgId, { name: "Staging" });

    expect(tx.sdkKey.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        environmentId: "env-new",
        type: "CLIENT",
        createdById: "user-1",
      }),
    });
  });

  it("revokes the keys of a deleted environment and records it", async () => {
    const { service, tx } = makeService();

    await service.delete("user-1", orgId, envA, { name: "Development" });

    expect(tx.sdkKey.updateMany).toHaveBeenCalledWith({
      where: { environmentId: envA, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(tx.sdkKeyAuditEvent.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ keyId: "abcDEF123456", action: "REVOKE", actorId: "user-1" }),
      ],
    });
  });

  it("only lets admins manage environments", async () => {
    const { service } = makeService("MANAGER");

    await expect(service.create("user-1", orgId, { name: "Staging" })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("rejects an order that does not list every environment", async () => {
    const { service } = makeService();

    await expect(service.reorder("user-1", orgId, { ids: [envA] })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("requires the exact name to delete and refuses the last environment", async () => {
    const { service } = makeService();
    await expect(service.delete("user-1", orgId, envA, { name: "wrong" })).rejects.toBeInstanceOf(
      BadRequestException,
    );

    const last = makeService("ADMIN", 1);
    await expect(
      last.service.delete("user-1", orgId, envA, { name: "Development" }),
    ).rejects.toThrow("The last environment cannot be deleted");
  });
});
