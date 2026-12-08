import { createClient, memoryStorage } from "@toggle-ctrl/js";
import type { ToggleCtrlClient } from "@toggle-ctrl/js";

import { asyncStorageAdapter } from "./async-storage-adapter.js";
import type { NativeClientOptions } from "./types.js";

// The web devtools overlay needs a DOM, so it is always off here.
export function createNativeClient(options: NativeClientOptions): ToggleCtrlClient {
  const storage = options.storage ? asyncStorageAdapter(options.storage) : memoryStorage();
  return createClient({ ...options, storage, devtools: false });
}
