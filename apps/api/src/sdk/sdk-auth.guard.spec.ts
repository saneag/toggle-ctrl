import { type ExecutionContext, ForbiddenException, UnauthorizedException } from "@nestjs/common";

import type { SdkKeyAuthService } from "../auth/sdk-key-auth.service.js";
import { SdkAuthGuard } from "./sdk-auth.guard.js";
import type { SdkError } from "./sdk-error.js";

const authenticated = {
  id: "row-1",
  keyId: "Abc123Abc123",
  type: "CLIENT" as const,
  environmentId: "env-1",
  organizationId: "org-1",
};

function run(
  headers: Record<string, string>,
  authenticate = vi.fn().mockResolvedValue(authenticated),
) {
  const request: { headers: Record<string, string>; sdkKey?: unknown } = { headers };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  const guard = new SdkAuthGuard({ authenticate } as unknown as SdkKeyAuthService);
  return { result: guard.canActivate(context), request, authenticate };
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

  it("maps a forbidden origin to ORIGIN_NOT_ALLOWED", async () => {
    const authenticate = vi.fn().mockRejectedValue(new ForbiddenException());
    const error = (await run({ authorization: "Bearer k" }, authenticate).result.catch(
      (caught) => caught,
    )) as SdkError;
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
});
