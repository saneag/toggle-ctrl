import { Progress } from "./ui/progress.js";
import type { UsageQuotaProps } from "./usage.types.js";

const resetFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export function UsageQuota({ monthToDate, quota, resetsAt }: UsageQuotaProps) {
  const percent = Math.min(100, Math.round((monthToDate / quota) * 100));

  return (
    <div className="space-y-2">
      <p className="text-sm">
        {monthToDate.toLocaleString()} of {quota.toLocaleString()} requests this month, resets on{" "}
        {resetFormatter.format(new Date(resetsAt))}
      </p>
      <Progress aria-label="Monthly requests used" value={percent} />
    </div>
  );
}
