import { storageKeys } from "./keys.js";
import { readJson, writeJson } from "./storage.js";
import type { StorageAdapter } from "./types.js";

function randomBytes(): number[] {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes);
}

function randomUuid(): string {
  const bytes = randomBytes();
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function loadAnonymousKey(storage: StorageAdapter): Promise<string> {
  const stored = await readJson<string>(storage, storageKeys.anonymous);
  if (typeof stored === "string" && stored) return stored;
  const created = randomUuid();
  await writeJson(storage, storageKeys.anonymous, created);
  return created;
}
