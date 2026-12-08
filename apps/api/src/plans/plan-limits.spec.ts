import { limitReachedMessage, planLimits } from "./plan-limits.js";

describe("planLimits", () => {
  it("defines the Free limits and leaves Pro unlimited", () => {
    expect(planLimits.FREE).toEqual({
      workspaces: 1,
      environments: 2,
      members: 3,
      monthlySdkRequests: 50_000,
    });
    expect(Object.values(planLimits.PRO).every((value) => value === null)).toBe(true);
  });

  it("builds a message from the limit", () => {
    expect(limitReachedMessage("environments", 2)).toContain("2 environments");
    expect(limitReachedMessage("workspaces", 1)).toContain("1 owned workspace.");
  });
});
