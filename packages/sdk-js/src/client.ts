import { evaluateToggle, murmurhash3_32, toUtf8Bytes } from "@toggle-ctrl/evaluator";

import { loadAnonymousKey } from "./anonymous-key.js";
import { isDevtoolsSwitchOn, loadDevtools, registerClient } from "./devtools-registry.js";
import { requestJson } from "./http.js";
import { storageKeys } from "./keys.js";
import { resolveFlag } from "./precedence.js";
import { localStorageAdapter, memoryStorage, readJson, writeJson } from "./storage.js";
import type {
  CacheEntry,
  ClientMode,
  ClientOptions,
  ClientStatus,
  FlagDetails,
  FlagMap,
  FlagsResponse,
  HttpResult,
  RuleToggle,
  RulesEntry,
  RulesResponse,
  SdkUser,
  ToggleCtrlClient,
} from "./types.js";

export const defaultBaseUrl = "https://toggle-ctrl.sanea.dev/api";

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

function userHash(key: string): string {
  return murmurhash3_32(toUtf8Bytes(key), 0).toString(16);
}

export function createClient(options: ClientOptions = {}): ToggleCtrlClient {
  const logger = options.logger ?? console;
  const defaults = options.defaults ?? {};
  const configuredUrl = options.baseUrl ?? defaultBaseUrl;
  const baseUrl = configuredUrl.endsWith("/") ? configuredUrl.slice(0, -1) : configuredUrl;
  const timeoutMs = options.timeoutMs ?? 3000;
  const fetchFunction = options.fetch ?? globalThis.fetch?.bind(globalThis);
  const key = options.key;

  let mode: ClientMode = "local";
  if (key?.startsWith("tc_client_")) mode = "client";
  else if (key?.startsWith("tc_server_")) mode = "server";
  else if (key) logger.error("[toggle-ctrl] The SDK key is not valid. Running in local mode.");
  if (mode === "server" && isBrowser()) {
    logger.error(
      "[toggle-ctrl] Server keys must never be used in a browser. Running in local mode.",
    );
    mode = "local";
  }
  if (mode !== "local" && !fetchFunction) {
    logger.error("[toggle-ctrl] No fetch function is available. Running in local mode.");
    mode = "local";
  }

  const keyId = mode === "local" ? undefined : key!.split("_")[2]!;
  const storage = options.storage ?? (mode === "server" ? memoryStorage() : localStorageAdapter());

  let status: ClientStatus = mode === "local" ? "local" : "loading";
  let serverFlags: FlagMap = options.bootstrap ?? {};
  let cachedFlags: FlagMap = {};
  let overrides: FlagMap = {};
  let toggles = new Map<string, RuleToggle>();
  let etag: string | null = null;
  let environmentId: string | undefined;
  let environmentName: string | undefined;
  let user: SdkUser = options.user ?? {};
  let userKey = user.key ?? "";
  let fetchCount = 0;
  let destroyed = false;
  const listeners = new Set<() => void>();
  const logged = new Set<string>();

  function logOnce(level: "warn" | "error", message: string): void {
    if (logged.has(message)) return;
    logged.add(message);
    logger[level](`[toggle-ctrl] ${message}`);
  }

  function notify(): void {
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        logger.error("[toggle-ctrl] A subscriber threw an error.", error);
      }
    }
  }

  function hasValues(): boolean {
    return (
      Object.keys(serverFlags).length > 0 || Object.keys(cachedFlags).length > 0 || toggles.size > 0
    );
  }

  async function request(method: "GET" | "POST", path: string, body?: unknown, extra = {}) {
    const init: RequestInit = {
      method,
      headers: {
        Authorization: `Bearer ${key}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...extra,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    };
    try {
      return await requestJson(fetchFunction!, `${baseUrl}${path}`, init, timeoutMs);
    } catch {
      return undefined;
    }
  }

  async function learnEnvironment(id: string): Promise<void> {
    if (id === environmentId) return;
    environmentId = id;
    await writeJson(storage, storageKeys.environment(keyId!), id);
    const stored = await readJson<FlagMap>(storage, storageKeys.overrides(id));
    overrides = { ...stored, ...overrides };
    if (Object.keys(overrides).length > 0) {
      await writeJson(storage, storageKeys.overrides(id), overrides);
    }
  }

  function failed(result: HttpResult | undefined): void {
    const detail = result ? `HTTP ${result.status}` : "network error";
    logOnce("error", `Could not load flags (${detail}). Using cached values and defaults.`);
    status = hasValues() ? "stale" : "error";
  }

  async function fetchFlags(): Promise<void> {
    const generation = ++fetchCount;
    const result = await request("POST", "/sdk/v1/flags", {
      user: { key: userKey, attributes: user.attributes ?? {} },
    });
    if (destroyed || generation !== fetchCount) return;
    const body = result?.body as FlagsResponse | undefined;
    if (result?.status === 200 && body && typeof body.flags === "object" && body.flags) {
      serverFlags = body.flags;
      environmentName = body.environment.name;
      status = "ready";
      await learnEnvironment(body.environment.id);
      const entry: CacheEntry = { flags: body.flags, evaluatedAt: body.evaluatedAt };
      await writeJson(storage, storageKeys.cache(body.environment.id, userHash(userKey)), entry);
    } else {
      failed(result);
    }
    notify();
  }

  async function fetchRules(): Promise<void> {
    const generation = ++fetchCount;
    const result = await request(
      "GET",
      "/sdk/v1/rules",
      undefined,
      etag ? { "If-None-Match": etag } : {},
    );
    if (destroyed || generation !== fetchCount) return;
    const body = result?.body as RulesResponse | undefined;
    if (result?.status === 200 && body && Array.isArray(body.toggles)) {
      toggles = new Map(body.toggles.map((toggle) => [toggle.name, toggle]));
      etag = result.etag;
      environmentName = body.environment.name;
      status = "ready";
      await learnEnvironment(body.environment.id);
      if (options.storage) {
        const entry: RulesEntry = { etag, environment: body.environment, toggles: body.toggles };
        await writeJson(storage, storageKeys.rules(keyId!), entry);
      }
    } else if (result?.status === 304) {
      status = "ready";
    } else {
      failed(result);
    }
    notify();
  }

  async function loadCache(): Promise<void> {
    if (!environmentId) return;
    const entry = await readJson<CacheEntry>(
      storage,
      storageKeys.cache(environmentId, userHash(userKey)),
    );
    cachedFlags = entry?.flags ?? {};
  }

  async function hydrate(): Promise<void> {
    if (mode !== "local") {
      environmentId = await readJson<string>(storage, storageKeys.environment(keyId!));
    }
    const stored = await readJson<FlagMap>(storage, storageKeys.overrides(environmentId));
    overrides = { ...stored, ...overrides };
    if (mode === "client") {
      if (!userKey) userKey = await loadAnonymousKey(storage);
      await loadCache();
    }
    if (mode === "server" && options.storage) {
      const entry = await readJson<RulesEntry>(storage, storageKeys.rules(keyId!));
      if (entry && Array.isArray(entry.toggles)) {
        toggles = new Map(entry.toggles.map((toggle) => [toggle.name, toggle]));
        etag = entry.etag;
      }
    }
  }

  async function start(): Promise<void> {
    try {
      await hydrate();
      if (destroyed) return;
      if (mode === "client") await fetchFlags();
      else if (mode === "server") await fetchRules();
      else notify();
    } catch (error) {
      logger.error("[toggle-ctrl] Unexpected error during startup.", error);
    }
  }

  const started = start();
  const readyPromise = new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, timeoutMs);
    void started.then(() => {
      clearTimeout(timer);
      resolve();
    });
  });

  function evaluationUser(given?: SdkUser) {
    if (!given?.key)
      logOnce("warn", "isEnabled was called without a user. Using an anonymous user.");
    return { key: given?.key ?? "anonymous", attributes: given?.attributes ?? {} };
  }

  function getDetails(name: string, given?: SdkUser): FlagDetails {
    let server = serverFlags[name];
    let reason: FlagDetails["reason"];
    const toggle = toggles.get(name);
    if (mode === "server" && toggle) {
      const result = evaluateToggle(toggle, evaluationUser(given));
      server = result.value;
      reason = result.reason;
    }
    const resolved = resolveFlag({
      override: overrides[name],
      server,
      cache: cachedFlags[name],
      fallback: defaults[name],
    });
    if (resolved.source === "missing" && status !== "loading") {
      logOnce("warn", `The flag "${name}" has no value and no default. Returning false.`);
    }
    return resolved.source === "server" && reason ? { ...resolved, reason } : resolved;
  }

  function persistOverrides(): void {
    void writeJson(storage, storageKeys.overrides(environmentId), overrides);
    notify();
  }

  const client: ToggleCtrlClient = {
    ready: () => readyPromise,
    isEnabled: (name, given) => getDetails(name, given).value,
    getAll(given) {
      const names = new Set([
        ...Object.keys(defaults),
        ...Object.keys(cachedFlags),
        ...Object.keys(serverFlags),
        ...toggles.keys(),
        ...Object.keys(overrides),
      ]);
      const all: FlagMap = {};
      for (const name of names) all[name] = getDetails(name, given).value;
      return all;
    },
    getDetails,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async identify(next) {
      if (mode !== "client") return;
      user = next;
      userKey = next.key ?? (await loadAnonymousKey(storage));
      serverFlags = {};
      await loadCache();
      status = "loading";
      notify();
      await fetchFlags();
    },
    async refresh() {
      if (mode === "client") await fetchFlags();
      else if (mode === "server") await fetchRules();
    },
    get status() {
      return status;
    },
    overrides: {
      set(name, value) {
        overrides = { ...overrides, [name]: value };
        persistOverrides();
      },
      clear(name) {
        overrides = { ...overrides };
        delete overrides[name];
        persistOverrides();
      },
      clearAll() {
        overrides = {};
        persistOverrides();
      },
    },
    destroy() {
      destroyed = true;
      listeners.clear();
      unregister?.();
    },
  };

  // Devtools asks the service once for reasons. The answer is shown only, never applied.
  async function loadReasons(): Promise<Record<string, string>> {
    if (mode !== "client") return {};
    const result = await request("POST", "/sdk/v1/flags?reasons=true", {
      user: { key: userKey, attributes: user.attributes ?? {} },
    });
    const body = result?.body as FlagsResponse | undefined;
    const reasons: Record<string, string> = {};
    for (const [name, reason] of Object.entries(body?.reasons ?? {})) reasons[name] = reason.kind;
    return reasons;
  }

  let unregister: (() => void) | undefined;
  if (isBrowser() && options.devtools !== false && isDevtoolsSwitchOn()) {
    unregister = registerClient({
      client,
      loadReasons,
      info: () => ({
        environmentName,
        mode,
        overrideNames: Object.keys(overrides),
        knownNames: [
          ...Object.keys(defaults),
          ...Object.keys(cachedFlags),
          ...Object.keys(serverFlags),
          ...toggles.keys(),
        ],
        serverNames: [...Object.keys(serverFlags), ...toggles.keys()],
        serverReady: status === "ready",
      }),
    });
    loadDevtools(logger);
  }

  return client;
}
