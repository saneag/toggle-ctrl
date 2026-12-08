import { type ArgumentsHost, BadRequestException } from "@nestjs/common";

import { SdkError } from "./sdk-error.js";
import { SdkExceptionFilter } from "./sdk-exception.filter.js";

function run(exception: unknown) {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ method: "POST", path: "/api/sdk/v1/flags" }),
    }),
  } as unknown as ArgumentsHost;
  new SdkExceptionFilter().catch(exception, host);
  return { status, json };
}

describe("SdkExceptionFilter", () => {
  it("maps an SdkError to its status and code", () => {
    const { status, json } = run(new SdkError(403, "KEY_TYPE_NOT_ALLOWED", "Server key needed."));
    expect(status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith({
      error: { code: "KEY_TYPE_NOT_ALLOWED", message: "Server key needed." },
    });
  });

  it("maps validation errors to INVALID_REQUEST", () => {
    const { status, json } = run(new BadRequestException("User key is required"));
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      error: { code: "INVALID_REQUEST", message: "User key is required" },
    });
  });

  it("hides the details of unexpected errors", () => {
    const { status, json } = run(new Error("db password leaked"));
    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      error: { code: "INTERNAL", message: "An unexpected server error occurred." },
    });
  });
});
