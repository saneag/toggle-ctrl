import {
  canChangeEnvironmentState,
  canDeleteToggle,
  generatePublicId,
  pickDefaultEnvironment,
  readEnvironmentName,
} from "./environment.util.js";

describe("environment permissions", () => {
  const open = { isProtected: false };
  const locked = { isProtected: true };

  it("lets admins change every environment", () => {
    expect(canChangeEnvironmentState("ADMIN", open)).toBe(true);
    expect(canChangeEnvironmentState("ADMIN", locked)).toBe(true);
  });

  it("lets managers change only unprotected environments", () => {
    expect(canChangeEnvironmentState("MANAGER", open)).toBe(true);
    expect(canChangeEnvironmentState("MANAGER", locked)).toBe(false);
  });

  it("never lets viewers change anything", () => {
    expect(canChangeEnvironmentState("VIEWER", open)).toBe(false);
    expect(canChangeEnvironmentState("VIEWER", locked)).toBe(false);
  });

  it("lets managers delete a toggle only when it is off in every protected environment", () => {
    expect(canDeleteToggle("MANAGER", [{ enabled: false }])).toBe(true);
    expect(canDeleteToggle("MANAGER", [{ enabled: false }, { enabled: true }])).toBe(false);
    expect(canDeleteToggle("ADMIN", [{ enabled: true }])).toBe(true);
    expect(canDeleteToggle("VIEWER", [])).toBe(false);
  });
});

describe("environment names and ids", () => {
  it("trims names and enforces 1 to 40 characters", () => {
    expect(readEnvironmentName("  Staging ")).toBe("Staging");
    expect(() => readEnvironmentName("   ")).toThrow();
    expect(() => readEnvironmentName("x".repeat(41))).toThrow();
    expect(() => readEnvironmentName(5)).toThrow();
  });

  it("generates 12 base62 characters", () => {
    const ids = new Set(Array.from({ length: 50 }, generatePublicId));
    expect(ids.size).toBe(50);
    for (const id of ids) expect(id).toMatch(/^[0-9A-Za-z]{12}$/);
  });

  it("defaults to Production, otherwise the last environment", () => {
    const named = [
      { name: "Development", position: 0 },
      { name: "production", position: 1 },
      { name: "Staging", position: 2 },
    ];
    expect(pickDefaultEnvironment(named).name).toBe("production");
    expect(pickDefaultEnvironment([named[0]!, named[2]!]).name).toBe("Staging");
  });
});
