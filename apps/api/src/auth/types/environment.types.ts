export type EnvironmentInput = {
  name?: unknown;
  isProtected?: unknown;
};

export type EnvironmentView = {
  id: string;
  publicId: string;
  name: string;
  position: number;
  isProtected: boolean;
  rulesVersion: number;
  createdAt: Date;
  updatedAt: Date;
};

export type EnvironmentSummary = {
  id: string;
  name: string;
  position: number;
  isProtected: boolean;
};

export type EnvironmentStateView = {
  environmentId: string;
  enabled: boolean;
  hasTargeting: boolean;
};
