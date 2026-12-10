import { defineConfig } from "vitest/config";

const databaseUrl =
  process.env.E2E_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/toggle-ctrl-test";
process.env.DATABASE_URL = databaseUrl;

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    globalSetup: ["tests/support/global-setup.ts"],
    include: ["tests/**/*.e2e-spec.ts"],
    env: {
      DATABASE_URL: databaseUrl,
      WEB_ORIGINS: "http://app.test",
      WEB_APP_URL: "http://app.test",
      // Generous limits so unrelated specs never hit them; sdk-limits.e2e-spec.ts sets tiny ones.
      SDK_RATE_LIMIT_KEY_BURST: "100000",
      SDK_RATE_LIMIT_KEY_IP_BURST: "100000",
      SDK_RATE_LIMIT_FAILED_AUTH_PER_MINUTE: "100000",
      SDK_FREE_MONTHLY_QUOTA: "1000000",
      AUTH_RATE_LIMIT_IP_PER_10_MINUTES: "100000",
      AUTH_RATE_LIMIT_EMAIL_PER_15_MINUTES: "100000",
      BILLING_PROVIDER: "fake",
      BILLING_FAKE_WEBHOOK_SECRET: "fake-webhook-secret",
    },
    fileParallelism: false,
    maxWorkers: 1,
    passWithNoTests: true,
  },
});
