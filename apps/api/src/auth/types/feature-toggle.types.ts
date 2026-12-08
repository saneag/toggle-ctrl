import type { Targeting } from "@toggle-ctrl/evaluator";

import type { EnvironmentStateView } from "./environment.types.js";

export type FeatureToggleInput = {
  name?: unknown;
  description?: unknown;
  enabledIn?: unknown;
};

export type FeatureToggleListFilters = {
  search?: string;
  state?: string;
  targeted?: string;
};

export type FeatureToggleEnvironmentInput = {
  enabled?: unknown;
  targeting?: unknown;
};

export type FeatureToggleEnvironmentPatch = {
  enabled?: boolean;
  targeting?: Targeting | null;
};

export type FeatureToggleFields = {
  name: string;
  description: string | null;
};

export type FeatureToggleState = FeatureToggleFields & {
  enabled: boolean;
  targeting: Targeting | null;
};

export type FeatureToggleSnapshot = FeatureToggleFields & {
  enabled?: boolean;
  targeting?: Targeting | null;
};

export type FeatureToggleView = FeatureToggleState & {
  id: string;
  environmentId: string;
  states: EnvironmentStateView[];
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  updatedBy: string;
};

export type FeatureTogglePageView = {
  toggles: FeatureToggleView[];
  page: number;
  total: number;
  hasMore: boolean;
};

export type DeletedFeatureToggleView = FeatureToggleView & {
  deletedAt: Date;
  deletedBy: string;
};

export type FeatureToggleAuditView = {
  id: string;
  action: string;
  actor: string;
  environmentId: string | null;
  environmentName: string | null;
  beforeState: FeatureToggleSnapshot | null;
  afterState: FeatureToggleSnapshot | null;
  createdAt: Date;
};

export type FeatureToggleRecord = FeatureToggleFields & {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: { name: string };
  updatedBy: { name: string };
  archivedBy: { name: string } | null;
  environmentStates: { environmentId: string; enabled: boolean; targeting: unknown }[];
};
