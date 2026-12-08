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
    },
    fileParallelism: false,
    maxWorkers: 1,
    passWithNoTests: true,
  },
});
