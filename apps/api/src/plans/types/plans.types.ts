import type { Plan } from "../../generated/prisma/enums.js";

export type PlanLimitKind = "workspaces" | "environments" | "members";

export type PlanLimitValues = {
  workspaces: number | null;
  environments: number | null;
  members: number | null;
  monthlySdkRequests: number | null;
};

export type PlanOwner = {
  id: string;
  plan: Plan;
  isSuperAdmin: boolean;
};

export type PlanLimitContext = {
  userId?: string;
  organizationId?: string;
};
