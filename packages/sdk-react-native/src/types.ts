import type { ClientOptions } from "@toggle-ctrl/js";

export type AsyncStorageLike = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

export type NativeClientOptions = Omit<ClientOptions, "storage" | "devtools"> & {
  storage?: AsyncStorageLike;
};
