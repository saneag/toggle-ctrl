import type { PrismaService } from "../prisma/prisma.service.js";
import { AuthService } from "./auth.service.js";
import type { EmailService } from "./email.service.js";
import type { SessionService } from "./session.service.js";

function createService(user: Record<string, unknown> | null, recentToken: unknown = null) {
  const send = vi.fn().mockResolvedValue(undefined);
  const create = vi.fn();
  const prisma = {
    user: { findUnique: vi.fn().mockResolvedValue(user) },
    accountToken: {
      findFirst: vi.fn().mockResolvedValue(recentToken),
      deleteMany: vi.fn(),
      create,
    },
    $transaction: vi.fn().mockResolvedValue(undefined),
  } as unknown as PrismaService;
  const email = {
    isConfigured: () => true,
    webUrl: () => "http://app.test",
    send,
  } as unknown as EmailService;
  return { service: new AuthService(prisma, {} as SessionService, email), send, create };
}

const activeUser = { id: "u1", name: "Ada", deactivatedAt: null, deletedAt: null };

describe("AuthService.requestPasswordReset", () => {
  it("emails a reset link to an active account", async () => {
    const { service, send, create } = createService(activeUser);
    await service.requestPasswordReset("Ada@Example.com");
    expect(create).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledWith(
      "ada@example.com",
      expect.objectContaining({
        subject: "Reset your Toggle Ctrl password",
        text: expect.stringContaining("http://app.test/set-password?token="),
        html: expect.stringContaining("Reset password"),
      }),
    );
  });

  it.each([
    ["an unknown email", null, null],
    ["a deactivated account", { ...activeUser, deactivatedAt: new Date() }, null],
    ["a request inside the cooldown", activeUser, { id: "t1" }],
  ])("sends nothing for %s", async (_label, user, recent) => {
    const { service, send, create } = createService(user, recent);
    await service.requestPasswordReset("ada@example.com");
    expect(create).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
});
