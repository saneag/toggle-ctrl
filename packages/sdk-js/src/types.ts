import type { EvaluationReason, ToggleRules } from "@toggle-ctrl/evaluator";

export type FlagSource = "override" | "server" | "cache" | "default" | "missing";

export type ClientStatus = "loading" | "ready" | "stale" | "local" | "error";

export type FlagMap = Record<string, boolean>;

export type UserAttributes = Record<string, string | number | boolean>;

export type SdkUser = {
  key?: string;
  attributes?: UserAttributes;
};

export type FlagDetails = {
  value: boolean;
  source: FlagSource;
  reason?: EvaluationReason;
};

export type StorageAdapter = {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
  removeItem(key: string): void | Promise<void>;
};

export type Logger = {
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
};

export type FetchFunction = (url: string, init?: RequestInit) => Promise<Response>;

export type ClientOptions = {
  key?: string;
  user?: SdkUser;
  defaults?: FlagMap;
  baseUrl?: string;
  timeoutMs?: number;
  storage?: StorageAdapter;
  bootstrap?: FlagMap;
  devtools?: boolean;
  fetch?: FetchFunction;
  logger?: Logger;
};

export type Overrides = {
  set(name: string, value: boolean): void;
  clear(name: string): void;
  clearAll(): void;
};

export type ToggleCtrlClient = {
  ready(): Promise<void>;
  isEnabled(name: string, user?: SdkUser): boolean;
  getAll(user?: SdkUser): FlagMap;
  getDetails(name: string, user?: SdkUser): FlagDetails;
  subscribe(listener: () => void): () => void;
  identify(user: SdkUser): Promise<void>;
  refresh(): Promise<void>;
  readonly status: ClientStatus;
  readonly overrides: Overrides;
  destroy(): void;
};

export type EnvironmentInfo = { id: string; name: string };

export type FlagsResponse = {
  environment: EnvironmentInfo;
  flags: FlagMap;
  reasons?: Record<string, EvaluationReason>;
  evaluatedAt: string;
};

export type RuleToggle = ToggleRules & { name: string };

export type RulesResponse = {
  environment: EnvironmentInfo;
  version: number;
  toggles: RuleToggle[];
};

export type CacheEntry = {
  flags: FlagMap;
  evaluatedAt: string;
};

export type RulesEntry = {
  etag: string | null;
  environment: EnvironmentInfo;
  toggles: RuleToggle[];
};

export type HttpResult = {
  status: number;
  body?: unknown;
  etag: string | null;
};

export type ClientMode = "local" | "client" | "server";

export type DevtoolsInfo = {
  environmentName?: string;
  mode: ClientMode;
  overrideNames: string[];
  knownNames: string[];
  serverNames: string[];
  serverReady: boolean;
};

export type DevtoolsEntry = {
  client: ToggleCtrlClient;
  info(): DevtoolsInfo;
  loadReasons(): Promise<Record<string, string>>;
};

export type DevtoolsRow = {
  name: string;
  value: boolean;
  source: FlagSource;
  reason?: string;
  overridden: boolean;
};
