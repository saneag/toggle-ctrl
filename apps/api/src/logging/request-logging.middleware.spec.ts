import { EventEmitter } from "node:events";

import { logger } from "./logger.js";
import { requestLoggingMiddleware } from "./request-logging.middleware.js";

function run(path: string, sdkKey?: { keyId: string; environmentId: string }) {
  const response = Object.assign(new EventEmitter(), {
    statusCode: 200,
    headers: {} as Record<string, string>,
    setHeader(name: string, value: string) {
      this.headers[name] = value;
    },
  });
  const request = {
    method: "POST",
    originalUrl: path,
    headers: {},
    sdkKey,
    route: { path: "/api/sdk/v1/flags" },
  };
  const next = vi.fn();
  requestLoggingMiddleware(request as never, response as never, next);
  response.emit("finish");
  return { response, next };
}

describe("requestLoggingMiddleware", () => {
  afterEach(() => vi.restoreAllMocks());

  it("logs one line with the request ID, route, status, latency and key", () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);

    const { response, next } = run("/api/sdk/v1/flags?secret=1", {
      keyId: "key-1",
      environmentId: "env-1",
    });

    expect(next).toHaveBeenCalled();
    expect(response.headers["X-Request-Id"]).toEqual(expect.any(String));
    expect(info).toHaveBeenCalledWith(
      {
        event: "http_request",
        requestId: response.headers["X-Request-Id"],
        method: "POST",
        route: "/api/sdk/v1/flags",
        status: 200,
        latencyMs: expect.any(Number),
        keyId: "key-1",
        environmentId: "env-1",
      },
      "request",
    );
  });

  it("does not log health checks", () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);

    run("/api/health/ready");

    expect(info).not.toHaveBeenCalled();
  });
});
