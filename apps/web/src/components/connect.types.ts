export type ConnectKeyType = "client" | "server" | "none";

export type ConnectSnippet = {
  title: string;
  code: string;
};

export type ConnectFramework = {
  id: string;
  label: string;
  keyType: ConnectKeyType;
  install: string | null;
  snippets: ConnectSnippet[];
};

export type ConnectPageProps = {
  organizationId: string;
};

export type ConnectFrameworkPanelProps = {
  framework: ConnectFramework;
  clientKey: string | null;
  baseUrl: string;
  keysLink: string;
};
