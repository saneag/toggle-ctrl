import { planLimits } from "../plans/plan-limits.js";
import type { UsageConfig } from "./types/usage.types.js";

function readNumber(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const value = Number(env[name]);
  return env[name] && Number.isFinite(value) && value > 0 ? value : fallback;
}

export function readUsageConfig(env: NodeJS.ProcessEnv = process.env): UsageConfig {
  return {
    key: {
      ratePerSecond: readNumber(env, "SDK_RATE_LIMIT_KEY_PER_SECOND", 50),
      burst: readNumber(env, "SDK_RATE_LIMIT_KEY_BURST", 200),
    },
    keyAndIp: {
      ratePerSecond: readNumber(env, "SDK_RATE_LIMIT_KEY_IP_PER_SECOND", 10),
      burst: readNumber(env, "SDK_RATE_LIMIT_KEY_IP_BURST", 30),
    },
    failedAuthPerMinute: readNumber(env, "SDK_RATE_LIMIT_FAILED_AUTH_PER_MINUTE", 20),
    freeMonthlyQuota: readNumber(
      env,
      "SDK_FREE_MONTHLY_QUOTA",
      planLimits.FREE.monthlySdkRequests!,
    ),
    trustProxy: Boolean(env.TRUST_PROXY) && env.TRUST_PROXY !== "false",
  };
}
