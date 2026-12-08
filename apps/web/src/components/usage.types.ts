import type { Environment, UsageReport } from "../types.js";

export type UsageCardProps = {
  organizationId: string;
};

export type UsageChartProps = {
  report: UsageReport;
  days: string[];
  environments: Environment[];
};

export type UsageQuotaProps = {
  monthToDate: number;
  quota: number;
  resetsAt: string;
};
