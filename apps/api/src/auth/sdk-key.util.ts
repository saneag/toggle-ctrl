import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

import type { NewSdkKey, ParsedSdkKey, SdkKeyKind, SdkKeyLifetime } from "./types/sdk-key.types.js";

const base62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const keyPattern = /^tc_(client|server)_([0-9A-Za-z]{12})_([A-Za-z0-9_-]{43})$/;

export const rotationGraceMs = 24 * 60 * 60 * 1000;

export function generateKeyId(): string {
  return Array.from({ length: 12 }, () => base62[randomInt(base62.length)]).join("");
}

export function hashSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

export function generateSdkKey(type: SdkKeyKind): NewSdkKey {
  const keyId = generateKeyId();
  const secret = randomBytes(32).toString("base64url");
  const key = `tc_${type.toLowerCase()}_${keyId}_${secret}`;
  return {
    key,
    keyId,
    type,
    secret: type === "CLIENT" ? secret : null,
    secretHash: type === "SERVER" ? hashSecret(secret) : null,
    secretHint: secret.slice(-4),
  };
}

export function parseSdkKey(value: string | undefined): ParsedSdkKey | null {
  const match = value ? keyPattern.exec(value) : null;
  if (!match) return null;
  return { type: match[1] === "client" ? "CLIENT" : "SERVER", keyId: match[2]!, secret: match[3]! };
}

export function secretMatches(stored: string, provided: string): boolean {
  const expected = Buffer.from(stored);
  const actual = Buffer.from(provided);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function isKeyActive(key: SdkKeyLifetime, now: Date): boolean {
  if (key.revokedAt) return false;
  return !key.expiresAt || key.expiresAt > now;
}

export function sdkKeyRecord(
  created: NewSdkKey,
  createdById: string,
  settings: { label?: string | null; allowedOrigins?: string[] } = {},
) {
  return {
    keyId: created.keyId,
    type: created.type,
    secret: created.secret,
    secretHash: created.secretHash,
    secretHint: created.secretHint,
    label: settings.label ?? null,
    allowedOrigins: settings.allowedOrigins ?? [],
    createdById,
  };
}

export function fullClientKey(keyId: string, secret: string): string {
  return `tc_client_${keyId}_${secret}`;
}
