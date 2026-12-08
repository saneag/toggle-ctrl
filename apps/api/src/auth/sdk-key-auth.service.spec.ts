import { ForbiddenException, UnauthorizedException } from "@nestjs/common";

import type { PrismaService } from "../prisma/prisma.service.js";
import { SdkKeyAuthService } from "./sdk-key-auth.service.js";
import { generateSdkKey } from "./sdk-key.util.js";
import type { SdkKeyKind } from "./types/sdk-key.types.js";

const now = new Date("2026-12-20T12:00:00Z");

function makeService(type: SdkKeyKind, overrides: Record<string, unknown> = {}) {
  const created = generateSdkKey(type);
  const row = {
    id: "key-1",
    keyId: created.keyId,
    type,
    secret: created.secret,
    secretHash: created.secretHash,
    allowedOrigins: [] as string[],
    expiresAt: null,
    revokedAt: null,
    environmentId: "env-1",
    environment: { organizationId: "org-1" },
    ...overrides,
  };
  const updateMany = vi.fn().mockResolvedValue({ count: 1 });
  const prisma = {
    sdkKey: { findUnique: vi.fn().mockResolvedValue(row), updateMany },
  } as unknown as PrismaService;
  return { service: new SdkKeyAuthService(prisma), key: created.key, updateMany };
}

describe("SdkKeyAuthService", () => {
  it("accepts a client key and returns its environment", async () => {
    const { service, key } = makeService("CLIENT");

    await expect(
      service.authenticate({ key, allowedTypes: ["CLIENT", "SERVER"] }, now),
    ).resolves.toMatchObject({
      id: "key-1",
      type: "CLIENT",
      environmentId: "env-1",
      organizationId: "org-1",
    });
  });

  it("accepts a server key by its hash", async () => {
    const { service, key } = makeService("SERVER");

    await expect(
      service.authenticate({ key, allowedTypes: ["SERVER"] }, now),
    ).resolves.toMatchObject({ type: "SERVER" });
  });

  it("rejects a wrong secret, a malformed key, and a key type the endpoint does not allow", async () => {
    const { service, key } = makeService("SERVER");
    const wrongSecret = `${key.slice(0, -4)}AAAA`;

    for (const attempt of [wrongSecret, "tc_server_bad", undefined]) {
      await expect(
        service.authenticate({ key: attempt, allowedTypes: ["SERVER"] }, now),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    }
    await expect(
      service.authenticate({ key, allowedTypes: ["CLIENT"] }, now),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("rejects revoked and expired keys but accepts one still in its grace period", async () => {
    const revoked = makeService("SERVER", { revokedAt: new Date("2026-12-20T11:00:00Z") });
    const expired = makeService("SERVER", { expiresAt: new Date("2026-12-20T11:00:00Z") });
    const grace = makeService("SERVER", { expiresAt: new Date("2026-12-20T13:00:00Z") });

    for (const { service, key } of [revoked, expired]) {
      await expect(
        service.authenticate({ key, allowedTypes: ["SERVER"] }, now),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    }
    await expect(
      grace.service.authenticate({ key: grace.key, allowedTypes: ["SERVER"] }, now),
    ).resolves.toMatchObject({ type: "SERVER" });
  });

  it("enforces allowed origins for client keys only when an Origin header exists", async () => {
    const { service, key } = makeService("CLIENT", {
      allowedOrigins: ["https://app.example.com"],
    });
    const options = { key, allowedTypes: ["CLIENT" as const] };

    await expect(service.authenticate(options, now)).resolves.toBeDefined();
    await expect(
      service.authenticate({ ...options, origin: "https://app.example.com" }, now),
    ).resolves.toBeDefined();
    await expect(
      service.authenticate({ ...options, origin: "https://evil.example.org" }, now),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("flags a server key used from a browser but still accepts it", async () => {
    const { service, key, updateMany } = makeService("SERVER");

    await service.authenticate(
      { key, origin: "https://app.example.com", allowedTypes: ["SERVER"] },
      now,
    );

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: "key-1", usedFromBrowserAt: null },
      data: { usedFromBrowserAt: now },
    });
  });

  it("updates the last used time at most once per minute", async () => {
    const { service, key, updateMany } = makeService("CLIENT");

    await service.authenticate({ key, allowedTypes: ["CLIENT"] }, now);

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: "key-1",
        OR: [{ lastUsedAt: null }, { lastUsedAt: { lt: new Date("2026-12-20T11:59:00Z") } }],
      },
      data: { lastUsedAt: now },
    });
  });
});
