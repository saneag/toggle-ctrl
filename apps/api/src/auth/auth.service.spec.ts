import { Logger } from "@nestjs/common";

import type { PrismaService } from "../prisma/prisma.service.js";
import { AuthService } from "./auth.service.js";
import type { EmailService } from "./email.service.js";
import type { SessionService } from "./session.service.js";

function createService(
  user: Record<string, unknown> | null,
  recentToken: unknown = null,
  smtpConfigured = true,
) {
  const send = vi.fn().mockResolvedValue(undefined);
  const create = vi.fn();
  const tx = {
    accountToken: { findUnique: vi.fn(), deleteMany: vi.fn() },
    user: { update: vi.fn() },
  };
  const prisma = {
    user: { findUnique: vi.fn().mockResolvedValue(user) },
    accountToken: {
      findFirst: vi.fn().mockResolvedValue(recentToken),
      deleteMany: vi.fn(),
      create,
    },
    $transaction: vi.fn((work: unknown) =>
      typeof work === "function" ? (work as (client: typeof tx) => unknown)(tx) : undefined,
    ),
  } as unknown as PrismaService;
  const email = {
    isConfigured: () => smtpConfigured,
    webUrl: () => "http://app.test",
    send,
  } as unknown as EmailService;
  return { service: new AuthService(prisma, {} as SessionService, email), send, create, tx };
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

describe("AuthService.requestPasswordReset without SMTP", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("never logs the reset link in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const warn = vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    const { service } = createService(activeUser, null, false);
    await service.requestPasswordReset("ada@example.com");
    expect(warn.mock.calls.flat().join(" ")).not.toContain("token=");
    warn.mockRestore();
  });
});

describe("AuthService.verifyEmail", () => {
  it("rejects a token issued for another purpose", async () => {
    const { service, tx } = createService(activeUser);
    tx.accountToken.findUnique.mockResolvedValue({
      userId: "u1",
      purpose: "SET_PASSWORD",
      expiresAt: new Date(Date.now() + 60_000),
      user: { deactivatedAt: null, deletedAt: null },
    });
    await expect(service.verifyEmail("token")).rejects.toMatchObject({ status: 400 });
    expect(tx.user.update).not.toHaveBeenCalled();
  });
});
