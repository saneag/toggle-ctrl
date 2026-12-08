import type { Request } from "express";

import { clientIp } from "./client-ip.util.js";

function makeRequest(forwarded?: string): Request {
  return {
    headers: forwarded ? { "x-forwarded-for": forwarded } : {},
    socket: { remoteAddress: "10.0.0.1" },
  } as unknown as Request;
}

describe("clientIp", () => {
  it("uses the socket address when the proxy is not trusted", () => {
    expect(clientIp(makeRequest("1.2.3.4"), false)).toBe("10.0.0.1");
  });

  it("uses the last forwarded address when the proxy is trusted", () => {
    expect(clientIp(makeRequest("9.9.9.9, 1.2.3.4"), true)).toBe("1.2.3.4");
  });

  it("falls back to the socket address without the header", () => {
    expect(clientIp(makeRequest(), true)).toBe("10.0.0.1");
  });
});
