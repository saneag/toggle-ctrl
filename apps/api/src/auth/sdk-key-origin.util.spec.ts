import { originAllowed, readAllowedOrigins } from "./sdk-key-origin.util.js";

describe("readAllowedOrigins", () => {
  it("trims, lowercases, and removes duplicates", () => {
    expect(
      readAllowedOrigins([
        " https://App.Example.com ",
        "https://app.example.com",
        "http://localhost:3000",
      ]),
    ).toEqual(["https://app.example.com", "http://localhost:3000"]);
  });

  it("accepts a single leading wildcard subdomain", () => {
    expect(readAllowedOrigins(["https://*.example.com"])).toEqual(["https://*.example.com"]);
  });

  it("treats a missing value as an empty list", () => {
    expect(readAllowedOrigins(undefined)).toEqual([]);
  });

  it.each([
    "not-a-list",
    ["https://example.com/"],
    ["https://example.com/path"],
    ["ftp://example.com"],
    ["example.com"],
    ["https://exa*mple.com"],
    ["https://*.*.example.com"],
    ["https://*example.com"],
    ["https://example.com:"],
    [42],
  ])("rejects %j", (value) => {
    expect(() => readAllowedOrigins(value)).toThrow();
  });

  it("allows at most 20 origins", () => {
    const origins = Array.from({ length: 21 }, (_, index) => `https://app${index}.example.com`);

    expect(() => readAllowedOrigins(origins)).toThrow("at most 20");
    expect(readAllowedOrigins(origins.slice(0, 20))).toHaveLength(20);
  });
});

describe("originAllowed", () => {
  it("allows any origin when the list is empty", () => {
    expect(originAllowed([], "https://anything.test")).toBe(true);
  });

  it("matches exact origins including the port", () => {
    const allowed = ["https://app.example.com", "http://localhost:3000"];

    expect(originAllowed(allowed, "https://app.example.com")).toBe(true);
    expect(originAllowed(allowed, "http://localhost:3000")).toBe(true);
    expect(originAllowed(allowed, "http://localhost:3001")).toBe(false);
    expect(originAllowed(allowed, "http://app.example.com")).toBe(false);
  });

  it("matches wildcard subdomains only", () => {
    const allowed = ["https://*.example.com"];

    expect(originAllowed(allowed, "https://app.example.com")).toBe(true);
    expect(originAllowed(allowed, "https://a.b.example.com")).toBe(true);
    expect(originAllowed(allowed, "https://example.com")).toBe(false);
    expect(originAllowed(allowed, "https://evilexample.com")).toBe(false);
    expect(originAllowed(allowed, "https://app.example.com.evil.test")).toBe(false);
    expect(originAllowed(allowed, "http://app.example.com")).toBe(false);
  });

  it("rejects malformed and null origins when a list is set", () => {
    const allowed = ["https://*.example.com"];

    expect(originAllowed(allowed, "null")).toBe(false);
    expect(originAllowed(allowed, "https://x.evil.test#.example.com")).toBe(false);
    expect(originAllowed(allowed, "https://x.example.com/path")).toBe(false);
  });
});
