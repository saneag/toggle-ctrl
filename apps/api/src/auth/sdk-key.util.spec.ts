import {
  generateSdkKey,
  hashSecret,
  isKeyActive,
  parseSdkKey,
  secretMatches,
} from "./sdk-key.util.js";

describe("sdk key generation and parsing", () => {
  it("creates a client key that keeps its secret and parses back", () => {
    const created = generateSdkKey("CLIENT");

    expect(created.key).toMatch(/^tc_client_[0-9A-Za-z]{12}_[A-Za-z0-9_-]{43}$/);
    expect(created.secret).not.toBeNull();
    expect(created.secretHash).toBeNull();
    expect(created.secretHint).toBe(created.key.slice(-4));
    expect(parseSdkKey(created.key)).toEqual({
      type: "CLIENT",
      keyId: created.keyId,
      secret: created.secret,
    });
  });

  it("creates a server key that stores only a hash", () => {
    const created = generateSdkKey("SERVER");

    expect(created.key.startsWith("tc_server_")).toBe(true);
    expect(created.secret).toBeNull();
    expect(created.secretHash).toBe(hashSecret(parseSdkKey(created.key)!.secret));
    expect(created.secretHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("parses secrets that contain underscores and dashes", () => {
    const secret = `a_b-${"c".repeat(39)}`;

    expect(parseSdkKey(`tc_server_abcDEF123456_${secret}`)).toEqual({
      type: "SERVER",
      keyId: "abcDEF123456",
      secret,
    });
  });

  it.each([
    undefined,
    "",
    "tc_live_abcDEF123456_" + "a".repeat(43),
    "tc_other_abcDEF123456_" + "a".repeat(43),
    "tc_client_short_" + "a".repeat(43),
    "tc_client_abcDEF123456_" + "a".repeat(42),
    "tc_client_abcDEF123456_" + "a".repeat(44),
    "tc_client_abcDEF12345_6_" + "a".repeat(43),
  ])("rejects %s", (value) => {
    expect(parseSdkKey(value)).toBeNull();
  });
});

describe("secret comparison", () => {
  it("accepts only the matching value", () => {
    expect(secretMatches("secret-value", "secret-value")).toBe(true);
    expect(secretMatches("secret-value", "secret-valuf")).toBe(false);
    expect(secretMatches("secret-value", "short")).toBe(false);
  });

  it("compares a presented secret with its stored hash", () => {
    expect(secretMatches(hashSecret("abc"), hashSecret("abc"))).toBe(true);
    expect(secretMatches(hashSecret("abc"), hashSecret("abd"))).toBe(false);
  });
});

describe("isKeyActive", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  const past = new Date("2026-12-20T11:00:00Z");
  const future = new Date("2026-12-20T13:00:00Z");

  it("is active without expiry or revocation", () => {
    expect(isKeyActive({ expiresAt: null, revokedAt: null }, now)).toBe(true);
  });

  it("stays active until the grace period ends", () => {
    expect(isKeyActive({ expiresAt: future, revokedAt: null }, now)).toBe(true);
    expect(isKeyActive({ expiresAt: past, revokedAt: null }, now)).toBe(false);
  });

  it("is inactive once revoked", () => {
    expect(isKeyActive({ expiresAt: null, revokedAt: past }, now)).toBe(false);
  });
});
