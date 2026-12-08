import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";

import { Clock } from "./clock.js";
import { TokenBucketLimiter } from "./token-bucket.js";
import type { LimitResult } from "./types/usage.types.js";
import { readUsageConfig } from "./usage.config.js";

const sweepIntervalMs = 60 * 1000;
const idleBucketMs = 10 * 60 * 1000;

@Injectable()
export class RateLimitService implements OnModuleInit, OnModuleDestroy {
  readonly trustProxy: boolean;
  private readonly keyLimiter: TokenBucketLimiter;
  private readonly keyAndIpLimiter: TokenBucketLimiter;
  private readonly failedAuthLimiter: TokenBucketLimiter;
  private sweepInterval: NodeJS.Timeout | undefined;

  constructor(clock: Clock) {
    const config = readUsageConfig();
    const now = () => clock.now();
    this.trustProxy = config.trustProxy;
    this.keyLimiter = new TokenBucketLimiter(config.key, now);
    this.keyAndIpLimiter = new TokenBucketLimiter(config.keyAndIp, now);
    this.failedAuthLimiter = new TokenBucketLimiter(
      { ratePerSecond: config.failedAuthPerMinute / 60, burst: config.failedAuthPerMinute },
      now,
    );
  }

  onModuleInit(): void {
    this.sweepInterval = setInterval(() => this.sweep(), sweepIntervalMs);
    this.sweepInterval.unref();
  }

  onModuleDestroy(): void {
    if (this.sweepInterval) clearInterval(this.sweepInterval);
  }

  // The per key and IP bucket goes first so a rejected request does not use up the key's tokens.
  takeForKey(keyId: string, ip: string): LimitResult {
    const perIp = this.keyAndIpLimiter.take(`${keyId}|${ip}`);
    if (!perIp.allowed) return perIp;
    return this.keyLimiter.take(keyId);
  }

  isBlockedByFailedAuth(ip: string): LimitResult {
    if (this.failedAuthLimiter.available(ip) >= 1) return { allowed: true, retryAfterSeconds: 0 };
    return this.failedAuthLimiter.take(ip);
  }

  recordFailedAuth(ip: string): void {
    this.failedAuthLimiter.take(ip);
  }

  private sweep(): void {
    this.keyLimiter.sweep(idleBucketMs);
    this.keyAndIpLimiter.sweep(idleBucketMs);
    this.failedAuthLimiter.sweep(idleBucketMs);
  }
}
