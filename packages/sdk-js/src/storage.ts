import type { StorageAdapter } from "./types.js";

export function memoryStorage(): StorageAdapter {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    },
  };
}

// Safari private mode throws on access. Node 25+ warns when localStorage is read, so skip it there.
function findLocalStorage(): Storage | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const storage = globalThis.localStorage;
    storage.setItem("toggle-ctrl:v1:probe", "1");
    storage.removeItem("toggle-ctrl:v1:probe");
    return storage;
  } catch {
    return undefined;
  }
}

export function localStorageAdapter(): StorageAdapter {
  const storage = findLocalStorage();
  if (!storage) return memoryStorage();
  const fallback = memoryStorage();
  return {
    getItem: (key) => {
      try {
        return storage.getItem(key);
      } catch {
        return fallback.getItem(key);
      }
    },
    setItem: (key, value) => {
      try {
        storage.setItem(key, value);
      } catch {
        void fallback.setItem(key, value);
      }
    },
    removeItem: (key) => {
      try {
        storage.removeItem(key);
      } catch {
        void fallback.removeItem(key);
      }
    },
  };
}

export async function readJson<T>(storage: StorageAdapter, key: string): Promise<T | undefined> {
  try {
    const raw = await storage.getItem(key);
    return raw === null ? undefined : (JSON.parse(raw) as T);
  } catch {
    return undefined;
  }
}

export async function writeJson(
  storage: StorageAdapter,
  key: string,
  value: unknown,
): Promise<void> {
  try {
    await storage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is best effort. Values stay in memory.
  }
}
