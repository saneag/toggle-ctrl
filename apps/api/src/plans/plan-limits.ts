import type { Plan } from "../generated/prisma/enums.js";
import type { PlanLimitKind, PlanLimitValues } from "./types/plans.types.js";

// null means unlimited. Changing a limit is a code change with a test.
export const planLimits: Record<Plan, PlanLimitValues> = {
  FREE: { workspaces: 1, environments: 2, members: 3, monthlySdkRequests: 50_000 },
  PRO: { workspaces: null, environments: null, members: null, monthlySdkRequests: null },
};

export function limitReachedMessage(kind: PlanLimitKind, max: number): string {
  const messages: Record<PlanLimitKind, string> = {
    workspaces: `The free plan includes ${max} owned ${max === 1 ? "workspace" : "workspaces"}. Upgrade to Pro for unlimited workspaces.`,
    environments: `The free plan includes ${max} environments per workspace. Upgrade to Pro for unlimited environments.`,
    members: `The free plan includes ${max} members per workspace, counting pending invitations. Upgrade to Pro for unlimited members.`,
  };
  return messages[kind];
}
