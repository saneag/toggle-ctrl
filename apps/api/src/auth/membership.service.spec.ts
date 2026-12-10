import type { PlanLimitsService } from "../plans/plan-limits.service.js";
import type { PrismaService } from "../prisma/prisma.service.js";
import type { EmailService } from "./email.service.js";
import { MembershipService } from "./membership.service.js";
import type { SessionUser } from "./types/session-user.js";

const actor = { id: "admin-1", name: "Admin" } as SessionUser;

function createService(existingUser: Record<string, unknown> | null) {
  const deleteUser = vi.fn();
  const prisma = {
    membership: {
      findUnique: vi.fn().mockResolvedValue({ role: "ADMIN" }),
      create: vi.fn().mockResolvedValue({ userId: "u2" }),
    },
    user: {
      findUnique: vi
        .fn()
        .mockResolvedValueOnce({ isSuperAdmin: false })
        .mockResolvedValue(existingUser),
      delete: deleteUser,
    },
    organization: { findUniqueOrThrow: vi.fn().mockResolvedValue({ name: "Acme" }) },
    $transaction: vi.fn().mockResolvedValue({ userId: "new-user" }),
  } as unknown as PrismaService;
  const email = {
    send: vi.fn().mockRejectedValue(new Error("smtp down")),
    webUrl: () => "http://app.test",
  } as unknown as EmailService;
  return {
    service: new MembershipService(prisma, email, {
      assertWritable: vi.fn().mockResolvedValue(undefined),
    } as unknown as PlanLimitsService),
    deleteUser,
  };
}

describe("MembershipService.add when email delivery fails", () => {
  it("keeps the membership for an existing user", async () => {
    const { service } = createService({ id: "u2", name: "Bob", deactivatedAt: null });
    const result = await service.add(actor, "org-1", { email: "bob@example.com", role: "VIEWER" });
    expect(result.setupRequired).toBe(false);
  });

  it("removes the new user it just created", async () => {
    const { service, deleteUser } = createService(null);
    await expect(
      service.add(actor, "org-1", { email: "new@example.com", name: "New", role: "VIEWER" }),
    ).rejects.toThrow("smtp down");
    expect(deleteUser).toHaveBeenCalledWith({ where: { id: "new-user" } });
  });
});

describe("MembershipService.add for an unverified account", () => {
  it("refuses to add an account that set a password but never verified its email", async () => {
    const { service } = createService({
      id: "u2",
      name: "Mallory",
      deactivatedAt: null,
      passwordHash: "hash",
      emailVerifiedAt: null,
    });
    await expect(
      service.add(actor, "org-1", { email: "bob@example.com", role: "VIEWER" }),
    ).rejects.toMatchObject({ status: 409 });
  });
});
