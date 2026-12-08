import type { ReactElement } from "react";

import type { CurrentUser, Organization, PlanReport } from "../types.js";

export type LimitNoticeProps = {
  message: string | null;
  children: ReactElement;
};

export type PlanBadgeProps = {
  user: Pick<CurrentUser, "plan" | "isSuperAdmin">;
};

export type PlanSummaryProps = {
  report: PlanReport;
};

export type ReadOnlyBannerProps = {
  organization: Organization;
};

export type TransferOwnershipSectionProps = {
  organization: Organization;
  onTransferred: () => void;
};
