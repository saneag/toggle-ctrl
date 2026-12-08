import { useQuery } from "@tanstack/react-query";

import { getPlanReport } from "../utils/get-plan-report.js";

export function usePlanReport() {
  return useQuery({
    queryKey: ["plan"],
    queryFn: getPlanReport,
    retry: false,
    staleTime: 30_000,
  });
}

export function useWorkspaceCreationLimit() {
  const report = usePlanReport().data;
  const limit = report?.limits.workspaces;
  const isReached = limit?.max != null && report!.workspaces.length >= limit.max;
  return { canCreate: !isReached, limitMessage: isReached ? limit.message : null };
}

// Only owners see environment and member hints; the API enforces the limits for everyone.
export function useWorkspaceLimitHints(organizationId: string) {
  const report = usePlanReport().data;
  const workspace = report?.workspaces.find((item) => item.id === organizationId);
  if (!report || !workspace) return { environments: null, members: null };
  const { environments, members } = report.limits;
  return {
    environments:
      environments.max != null && workspace.environments >= environments.max
        ? environments.message
        : null,
    members: members.max != null && workspace.members >= members.max ? members.message : null,
  };
}
