export type UsageItem = {
  date: string;
  environmentId: string | null;
  requests: number;
  rateLimited: number;
  rejected: number;
};

export type UsageReport = {
  from: string;
  to: string;
  items: UsageItem[];
  monthToDate: number;
  quota: number | null;
  resetsAt: string;
};
