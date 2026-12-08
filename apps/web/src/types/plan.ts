export type PlanLimitView = { max: number | null; message: string | null };

export type PlanWorkspaceUsage = {
  id: string;
  name: string;
  readOnly: boolean;
  environments: number;
  members: number;
  sdkRequests: number;
};

export type PlanReport = {
  plan: "FREE" | "PRO";
  planSource: "DEFAULT" | "MANUAL" | "SUBSCRIPTION";
  limits: {
    workspaces: PlanLimitView;
    environments: PlanLimitView;
    members: PlanLimitView;
  };
  monthlySdkRequests: number | null;
  workspaces: PlanWorkspaceUsage[];
};

export type TransferOwnershipVariables = { organizationId: string; userId: string };
