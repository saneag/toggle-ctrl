import { useQuery } from "@tanstack/react-query";

import { getUsage, lastThirtyDays } from "../utils/usage.js";

export function useUsageReport(organizationId: string) {
  const range = lastThirtyDays();
  const query = useQuery({
    queryKey: ["usage", organizationId, range.to],
    queryFn: () => getUsage(organizationId, range.from, range.to),
    staleTime: 60_000,
  });
  return { ...query, days: range.days };
}
