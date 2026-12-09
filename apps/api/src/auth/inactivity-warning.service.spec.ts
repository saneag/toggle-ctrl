import { describe, expect, it, vi } from "vitest";

import type { PrismaService } from "../prisma/prisma.service.js";
import type { EmailService } from "./email.service.js";
import { InactivityWarningService } from "./inactivity-warning.service.js";

const dayMs = 24 * 60 * 60 * 1000;

function createService(users: { in7: unknown[]; in30: unknown[] }) {
  const findMany = vi.fn().mockResolvedValueOnce(users.in7).mockResolvedValueOnce(users.in30);
  const update = vi.fn().mockResolvedValue({});
  const send = vi.fn().mockResolvedValue(undefined);
  const prisma = { user: { findMany, update } } as unknown as PrismaService;
  const email = {
    isConfigured: () => true,
    webUrl: () => "https://app.test",
    send,
  } as unknown as EmailService;
  return { service: new InactivityWarningService(prisma, email), findMany, update, send };
}

function user(lastActiveDaysAgo: number) {
  return {
    id: "u1",
    email: "ada@example.com",
    name: "Ada",
    lastActiveAt: new Date(Date.now() - lastActiveDaysAgo * dayMs),
    ownedOrganizations: [{ name: "Acme" }],
  };
}

describe("InactivityWarningService", () => {
  it("sends the 7-day warning and marks both warnings as sent", async () => {
    const { service, send, update } = createService({ in7: [user(724)], in30: [] });

    await service.run();

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][1].subject).toContain("7 days");
    const data = update.mock.calls[0][0].data;
    expect(data.inactivityWarning7SentAt).toBeInstanceOf(Date);
    expect(data.inactivityWarning30SentAt).toBeInstanceOf(Date);
  });

  it("sends the 30-day warning and marks only that warning", async () => {
    const { service, send, update } = createService({ in7: [], in30: [user(701)] });

    await service.run();

    expect(send.mock.calls[0][1].subject).toContain("30 days");
    expect(update.mock.calls[0][0].data).not.toHaveProperty("inactivityWarning7SentAt");
  });

  it("does not mark a warning when the email fails", async () => {
    const { service, send, update } = createService({ in7: [], in30: [user(701)] });
    send.mockRejectedValueOnce(new Error("smtp down"));

    await service.run();

    expect(update).not.toHaveBeenCalled();
  });
});
