import type { StorageAdapter } from "@toggle-ctrl/js";

import type { AsyncStorageLike } from "./types.js";

// Storage is best effort: a failing AsyncStorage must never break the client.
export function asyncStorageAdapter(storage: AsyncStorageLike): StorageAdapter {
  return {
    getItem: async (key) => {
      try {
        return await storage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem: async (key, value) => {
      try {
        await storage.setItem(key, value);
      } catch {
        // Ignored, values stay in memory.
      }
    },
    removeItem: async (key) => {
      try {
        await storage.removeItem(key);
      } catch {
        // Ignored, values stay in memory.
      }
    },
  };
}
