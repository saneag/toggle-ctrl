import type { Targeting } from "./targeting.js";

export type FeatureToggleEnvironmentSummary = {
  environmentId: string;
  enabled: boolean;
  hasTargeting: boolean;
};

export type FeatureToggle = {
  id: string;
  name: string;
  description: string | null;
  environmentId: string;
  enabled: boolean;
  targeting: Targeting | null;
  states: FeatureToggleEnvironmentSummary[];
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
};

export type FeatureTogglePage = {
  toggles: FeatureToggle[];
  page: number;
  total: number;
  hasMore: boolean;
};

export type DeletedFeatureToggle = FeatureToggle & {
  deletedAt: string;
  deletedBy: string;
};

export type FeatureToggleState = Pick<FeatureToggle, "name" | "description"> & {
  enabled?: boolean;
  targeting?: Targeting | null;
};

export type FeatureToggleAuditEvent = {
  id: string;
  action: "CREATE" | "UPDATE" | "TOGGLE" | "ARCHIVE" | "DELETE" | "RESTORE";
  actor: string;
  environmentId: string | null;
  environmentName: string | null;
  beforeState: FeatureToggleState | null;
  afterState: FeatureToggleState | null;
  createdAt: string;
};

export type FeatureToggleInput = {
  name?: string;
  description?: string | null;
  enabledIn?: string[];
};

export type FeatureToggleEnvironmentInput = {
  enabled?: boolean;
  targeting?: Targeting | null;
};

export type FeatureToggleStateFilter = "on" | "off";

export type FeatureToggleFilters = {
  search: string;
  state: FeatureToggleStateFilter | null;
  targeted: boolean;
};
