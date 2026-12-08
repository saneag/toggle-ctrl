import type { ReactNode } from "react";

export type CodeBlockProps = {
  code: string;
  label: string;
};

export type DocsSectionProps = {
  id: string;
  title: string;
  children: ReactNode;
};

export type SdkOpenApiOperation = {
  summary?: string;
};

export type SdkOpenApi = {
  paths: Record<string, Record<string, SdkOpenApiOperation>>;
};

export type SdkEndpoint = {
  method: string;
  path: string;
  summary: string;
};
