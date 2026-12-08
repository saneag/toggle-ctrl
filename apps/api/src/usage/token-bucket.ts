import type { BucketConfig, BucketState, LimitResult } from "./types/usage.types.js";

export class TokenBucketLimiter {
  private readonly buckets = new Map<string, BucketState>();

  constructor(
    private readonly config: BucketConfig,
    private readonly now: () => number,
  ) {}

  take(key: string): LimitResult {
    const bucket = this.refill(key);
    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      return { allowed: true, retryAfterSeconds: 0 };
    }
    const secondsToToken = (1 - bucket.tokens) / this.config.ratePerSecond;
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil(secondsToToken)) };
  }

  available(key: string): number {
    return this.refill(key).tokens;
  }

  sweep(idleMs: number): void {
    const cutoff = this.now() - idleMs;
    for (const [key, bucket] of this.buckets) {
      if (bucket.updatedAt < cutoff) this.buckets.delete(key);
    }
  }

  private refill(key: string): BucketState {
    const now = this.now();
    const bucket = this.buckets.get(key) ?? { tokens: this.config.burst, updatedAt: now };
    const elapsedSeconds = Math.max(0, now - bucket.updatedAt) / 1000;
    bucket.tokens = Math.min(
      this.config.burst,
      bucket.tokens + elapsedSeconds * this.config.ratePerSecond,
    );
    bucket.updatedAt = now;
    this.buckets.set(key, bucket);
    return bucket;
  }
}
