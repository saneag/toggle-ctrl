import type { AuthenticatedSdkKey } from "../../auth/types/sdk-key.types.js";

export type BucketConfig = {
  ratePerSecond: number;
  burst: number;
};

export type LimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

export type BucketState = {
  tokens: number;
  updatedAt: number;
};

export type UsageConfig = {
  key: BucketConfig;
  keyAndIp: BucketConfig;
  failedAuthPerMinute: number;
  freeMonthlyQuota: number;
  trustProxy: boolean;
};

export type UsageOutcome = "counted" | "rateLimited" | "rejected";

export type UsageCounter = {
  organizationId: string;
  environmentId: string;
  sdkKeyId: string;
  date: string;
  requests: number;
  rateLimited: number;
  rejected: number;
};

export type UsageKey = Pick<AuthenticatedSdkKey, "id" | "environmentId" | "organizationId">;

export type QuotaStatus = {
  blocked: boolean;
  retryAfterSeconds: number;
};

export type OrganizationQuotaState = {
  free: boolean;
  month: string;
  count: number;
  loadedAt: number;
  notified: Set<number>;
};

export type UsageReport = {
  from: string;
  to: string;
  items: {
    date: string;
    environmentId: string | null;
    requests: number;
    rateLimited: number;
    rejected: number;
  }[];
  monthToDate: number;
  quota: number | null;
  resetsAt: string;
};
