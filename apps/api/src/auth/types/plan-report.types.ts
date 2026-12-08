import type { Plan, PlanSource } from "../../generated/prisma/enums.js";

export type PlanLimitView = {
  max: number | null;
  message: string | null;
};

export type PlanWorkspaceUsage = {
  id: string;
  name: string;
  readOnly: boolean;
  environments: number;
  members: number;
  sdkRequests: number;
};

export type PlanReport = {
  plan: Plan;
  planSource: PlanSource;
  limits: {
    workspaces: PlanLimitView;
    environments: PlanLimitView;
    members: PlanLimitView;
  };
  monthlySdkRequests: number | null;
  workspaces: PlanWorkspaceUsage[];
};
