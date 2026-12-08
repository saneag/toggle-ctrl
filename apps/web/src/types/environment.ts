export type Environment = {
  id: string;
  publicId: string;
  name: string;
  position: number;
  isProtected: boolean;
  rulesVersion: number;
  createdAt: string;
  updatedAt: string;
};

export type EnvironmentInput = {
  name?: string;
  isProtected?: boolean;
};

export type EnvironmentSelection = {
  environment: Environment | null;
  selectEnvironment: (environmentId: string) => void;
};
