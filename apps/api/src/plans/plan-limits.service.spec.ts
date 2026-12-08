import type { PrismaService } from "../prisma/prisma.service.js";
import { PlanLimitsService } from "./plan-limits.service.js";

type Options = {
  plan?: "FREE" | "PRO";
  isSuperAdmin?: boolean;
  owned?: number;
  environments?: number;
  members?: number;
  invitations?: number;
  oldestOwnedId?: string;
};

function makeService(options: Options = {}) {
  const owner = {
    id: "owner",
    plan: options.plan ?? "FREE",
    isSuperAdmin: options.isSuperAdmin ?? false,
  };
  const prisma = {
    user: { findUniqueOrThrow: vi.fn().mockResolvedValue(owner) },
    organization: {
      findUniqueOrThrow: vi.fn().mockResolvedValue({ owner }),
      count: vi.fn().mockResolvedValue(options.owned ?? 0),
      findFirst: vi.fn().mockResolvedValue({ id: options.oldestOwnedId ?? "org-1" }),
    },
    environment: { count: vi.fn().mockResolvedValue(options.environments ?? 0) },
    membership: { count: vi.fn().mockResolvedValue(options.members ?? 0) },
    invitation: { count: vi.fn().mockResolvedValue(options.invitations ?? 0) },
  } as unknown as PrismaService;
  return new PlanLimitsService(prisma);
}

describe("PlanLimitsService.assertCanCreate", () => {
  it("blocks a Free user who already owns a workspace", async () => {
    const service = makeService({ owned: 1 });
    await expect(service.assertCanCreate("workspaces", { userId: "owner" })).rejects.toMatchObject({
      status: 402,
      response: { code: "PLAN_LIMIT", limit: "workspaces", max: 1 },
    });
  });

  it("blocks the third environment on Free", async () => {
    const service = makeService({ environments: 2 });
    await expect(
      service.assertCanCreate("environments", { organizationId: "org-1" }),
    ).rejects.toMatchObject({ response: { limit: "environments", max: 2 } });
  });

  it("counts pending invitations as members", async () => {
    const service = makeService({ members: 2, invitations: 1 });
    await expect(
      service.assertCanCreate("members", { organizationId: "org-1" }),
    ).rejects.toMatchObject({ response: { limit: "members", max: 3 } });
  });

  it("allows creation below the limit", async () => {
    const service = makeService({ members: 1, invitations: 1 });
    await expect(
      service.assertCanCreate("members", { organizationId: "org-1" }),
    ).resolves.toBeUndefined();
  });

  it("never blocks Pro owners or super admins", async () => {
    const pro = makeService({ plan: "PRO", owned: 9, environments: 9, members: 9 });
    await expect(pro.assertCanCreate("workspaces", { userId: "owner" })).resolves.toBeUndefined();
    await expect(
      pro.assertCanCreate("environments", { organizationId: "org-1" }),
    ).resolves.toBeUndefined();
    const admin = makeService({ isSuperAdmin: true, owned: 9 });
    await expect(admin.assertCanCreate("workspaces", { userId: "owner" })).resolves.toBeUndefined();
  });
});

describe("PlanLimitsService.isReadOnly", () => {
  it("keeps the oldest owned workspace of a Free owner editable", async () => {
    const service = makeService({ oldestOwnedId: "org-1" });
    await expect(service.isReadOnly("org-1")).resolves.toBe(false);
    await expect(service.isReadOnly("org-2")).resolves.toBe(true);
  });

  it("never makes Pro or super admin workspaces read-only", async () => {
    await expect(makeService({ plan: "PRO" }).isReadOnly("org-2")).resolves.toBe(false);
    await expect(makeService({ isSuperAdmin: true }).isReadOnly("org-2")).resolves.toBe(false);
  });

  it("throws a read-only error from assertWritable", async () => {
    await expect(makeService().assertWritable("org-2")).rejects.toMatchObject({
      status: 402,
      response: { code: "WORKSPACE_READ_ONLY" },
    });
  });
});
