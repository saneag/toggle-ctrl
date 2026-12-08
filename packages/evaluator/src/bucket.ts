import { murmurhash3_32 } from "./murmurhash3.js";
import { toUtf8Bytes } from "./utf8.js";

export const bucketCount = 10_000;

export function rolloutBucket(toggleId: string, userKey: string): number {
  return murmurhash3_32(toUtf8Bytes(`${toggleId}:${userKey}`), 0) % bucketCount;
}
