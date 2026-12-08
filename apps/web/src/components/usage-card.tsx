import { useQuery } from "@tanstack/react-query";

import { useUsageReport } from "../hooks/use-usage-report.js";
import { getEnvironments } from "../utils/environments.js";
import { UsageChart } from "./usage-chart.js";
import { UsageQuota } from "./usage-quota.js";
import type { UsageCardProps } from "./usage.types.js";

export function UsageCard({ organizationId }: UsageCardProps) {
  const usageQuery = useUsageReport(organizationId);
  const environmentsQuery = useQuery({
    queryKey: ["environments", organizationId],
    queryFn: () => getEnvironments(organizationId),
  });
  const report = usageQuery.data;
  const environments = environmentsQuery.data ?? [];
  const hasRequests = Boolean(report?.items.some((item) => item.requests > 0));

  return (
    <section
      aria-labelledby="usage-title"
      className="border-border bg-card mt-6 space-y-4 rounded-xl border p-6"
    >
      <div>
        <h2 className="font-semibold" id="usage-title">
          SDK requests
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">Daily requests for the last 30 days.</p>
      </div>
      {usageQuery.isPending ? (
        <p className="text-muted-foreground text-sm" role="status">
          Loading usage…
        </p>
      ) : usageQuery.isError ? (
        <p className="text-destructive text-sm" role="alert">
          {usageQuery.error.message}
        </p>
      ) : (
        <>
          {report && report.quota !== null && (
            <UsageQuota
              monthToDate={report.monthToDate}
              quota={report.quota}
              resetsAt={report.resetsAt}
            />
          )}
          {report && hasRequests ? (
            <UsageChart days={usageQuery.days} environments={environments} report={report} />
          ) : (
            <p className="text-muted-foreground text-sm">No requests yet</p>
          )}
        </>
      )}
    </section>
  );
}
