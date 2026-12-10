import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";

import { TokenBucketLimiter } from "../usage/token-bucket.js";
import type { LimitResult } from "../usage/types/usage.types.js";
import type { AuthRateLimitConfig } from "./types/auth-rate-limit.types.js";

const sweepIntervalMs = 60 * 1000;
const idleBucketMs = 30 * 60 * 1000;

function readNumber(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const value = Number(env[name]);
  return env[name] && Number.isFinite(value) && value > 0 ? value : fallback;
}

export function readAuthRateLimitConfig(env: NodeJS.ProcessEnv = process.env): AuthRateLimitConfig {
  return {
    ipAttemptsPer10Minutes: readNumber(env, "AUTH_RATE_LIMIT_IP_PER_10_MINUTES", 30),
    emailAttemptsPer15Minutes: readNumber(env, "AUTH_RATE_LIMIT_EMAIL_PER_15_MINUTES", 10),
    trustProxy: Boolean(env.TRUST_PROXY) && env.TRUST_PROXY !== "false",
  };
}

@Injectable()
export class AuthRateLimitService implements OnModuleInit, OnModuleDestroy {
  readonly trustProxy: boolean;
  private readonly ipLimiter: TokenBucketLimiter;
  private readonly emailLimiter: TokenBucketLimiter;
  private sweepInterval: NodeJS.Timeout | undefined;

  constructor() {
    const config = readAuthRateLimitConfig();
    const now = () => Date.now();
    this.trustProxy = config.trustProxy;
    this.ipLimiter = new TokenBucketLimiter(
      { ratePerSecond: config.ipAttemptsPer10Minutes / 600, burst: config.ipAttemptsPer10Minutes },
      now,
    );
    this.emailLimiter = new TokenBucketLimiter(
      {
        ratePerSecond: config.emailAttemptsPer15Minutes / 900,
        burst: config.emailAttemptsPer15Minutes,
      },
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

  take(ip: string, email?: string): LimitResult {
    const perIp = this.ipLimiter.take(ip);
    if (!perIp.allowed || !email) return perIp;
    return this.emailLimiter.take(email);
  }

  private sweep(): void {
    this.ipLimiter.sweep(idleBucketMs);
    this.emailLimiter.sweep(idleBucketMs);
  }
}
