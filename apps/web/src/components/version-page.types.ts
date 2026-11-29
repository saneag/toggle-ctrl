export type VersionInfo = {
  commit: string;
  builtAt: string | null;
  environment?: string;
};

export type VersionCardProps = {
  title: string;
  version: VersionInfo;
};
