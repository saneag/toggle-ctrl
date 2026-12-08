import { type ExecutionContext, UnauthorizedException } from "@nestjs/common";

import { EventEmitter } from "node:events";

import { OriginNotAllowedException, type SdkKeyAuthService } from "../auth/sdk-key-auth.service.js";
import type { QuotaService } from "../usage/quota.service.js";
import type { RateLimitService } from "../usage/rate-limit.service.js";
import type { UsageService } from "../usage/usage.service.js";
import { SdkAuthGuard } from "./sdk-auth.guard.js";
import type { SdkError } from "./sdk-error.js";

const authenticated = {
  id: "row-1",
  keyId: "Abc123Abc123",
  type: "CLIENT" as const,
  environmentId: "env-1",
  organizationId: "org-1",
};

const allowed = { allowed: true, retryAfterSeconds: 0 };

function run(
  headers: Record<string, string>,
  authenticate = vi.fn().mockResolvedValue(authenticated),
  overrides: { limits?: Partial<RateLimitService>; quota?: unknown } = {},
) {
  const request = {
    headers,
    socket: { remoteAddress: "1.2.3.4" },
  } as { headers: Record<string, string>; socket: object; sdkKey?: unknown };
  const response = new EventEmitter() as EventEmitter & { statusCode: number };
  response.statusCode = 200;
  const context = {
    switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }),
  } as unknown as ExecutionContext;
  const limits = {
    trustProxy: false,
    isBlockedByFailedAuth: vi.fn().mockReturnValue(allowed),
    recordFailedAuth: vi.fn(),
    takeForKey: vi.fn().mockReturnValue(allowed),
    ...overrides.limits,
  };
  const usage = { record: vi.fn() };
  const quota = overrides.quota ?? {
    check: vi.fn().mockResolvedValue({ blocked: false, retryAfterSeconds: 0 }),
    onCounted: vi.fn(),
  };
  const guard = new SdkAuthGuard(
    { authenticate } as unknown as SdkKeyAuthService,
    limits as unknown as RateLimitService,
    usage as unknown as UsageService,
    quota as QuotaService,
  );
  return {
    result: guard.canActivate(context),
    request,
    response,
    authenticate,
    limits,
    usage,
    quota,
  };
}

describe("SdkAuthGuard", () => {
  it("requires an Authorization header", async () => {
    await expect(run({}).result).rejects.toMatchObject({ code: "MISSING_KEY" });
  });

  it("rejects a header that is not a Bearer token", async () => {
    await expect(run({ authorization: "Basic abc" }).result).rejects.toMatchObject({
      code: "INVALID_KEY",
    });
  });

  it("maps an unauthorized key to INVALID_KEY", async () => {
    const authenticate = vi.fn().mockRejectedValue(new UnauthorizedException());
    await expect(run({ authorization: "Bearer k" }, authenticate).result).rejects.toMatchObject({
      code: "INVALID_KEY",
    });
  });

  it("maps a forbidden origin to ORIGIN_NOT_ALLOWED and records it as rejected", async () => {
    const authenticate = vi.fn().mockRejectedValue(new OriginNotAllowedException(authenticated));
    const { result, usage } = run({ authorization: "Bearer k" }, authenticate);
    const error = (await result.catch((caught) => caught)) as SdkError;
    expect(usage.record).toHaveBeenCalledWith(authenticated, "rejected");
    expect(error.code).toBe("ORIGIN_NOT_ALLOWED");
    expect(error.getStatus()).toBe(403);
  });

  it("attaches the key and passes the origin on success", async () => {
    const { result, request, authenticate } = run({
      authorization: "Bearer tc_client_key",
      origin: "https://app.example.com",
    });
    await expect(result).resolves.toBe(true);
    expect(request.sdkKey).toEqual(authenticated);
    expect(authenticate).toHaveBeenCalledWith({
      key: "tc_client_key",
      origin: "https://app.example.com",
      allowedTypes: ["CLIENT", "SERVER"],
    });
  });

  it("counts failed authentication per IP and blocks an IP that guessed too often", async () => {
    const authenticate = vi.fn().mockRejectedValue(new UnauthorizedException());
    const failed = run({ authorization: "Bearer k" }, authenticate);
    await expect(failed.result).rejects.toMatchObject({ code: "INVALID_KEY" });
    expect(failed.limits.recordFailedAuth).toHaveBeenCalledWith("1.2.3.4");

    const blocked = run({ authorization: "Bearer k" }, undefined, {
      limits: {
        isBlockedByFailedAuth: vi.fn().mockReturnValue({ allowed: false, retryAfterSeconds: 7 }),
      },
    });
    await expect(blocked.result).rejects.toMatchObject({
      code: "RATE_LIMITED",
      retryAfterSeconds: 7,
    });
    expect(blocked.authenticate).not.toHaveBeenCalled();
  });

  it("answers RATE_LIMITED with the wait time when a bucket is empty", async () => {
    const { result, response, usage } = run({ authorization: "Bearer k" }, undefined, {
      limits: { takeForKey: vi.fn().mockReturnValue({ allowed: false, retryAfterSeconds: 3 }) },
    });
    await expect(result).rejects.toMatchObject({ code: "RATE_LIMITED", retryAfterSeconds: 3 });
    response.statusCode = 429;
    response.emit("finish");
    expect(usage.record).toHaveBeenCalledWith(authenticated, "rateLimited");
  });

  it("answers QUOTA_EXCEEDED when the Free quota is used up", async () => {
    const quota = { check: vi.fn().mockResolvedValue({ blocked: true, retryAfterSeconds: 90 }) };
    const { result } = run({ authorization: "Bearer k" }, undefined, { quota });
    await expect(result).rejects.toMatchObject({ code: "QUOTA_EXCEEDED", retryAfterSeconds: 90 });
  });

  it("records counted and rejected outcomes when the response finishes", async () => {
    const counted = run({ authorization: "Bearer k" });
    await counted.result;
    counted.response.emit("finish");
    expect(counted.usage.record).toHaveBeenCalledWith(authenticated, "counted");

    const rejected = run({ authorization: "Bearer k" });
    await rejected.result;
    rejected.response.statusCode = 403;
    rejected.response.emit("finish");
    expect(rejected.usage.record).toHaveBeenCalledWith(authenticated, "rejected");
  });
});
