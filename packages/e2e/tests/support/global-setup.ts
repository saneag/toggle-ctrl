import { execFileSync } from "node:child_process";

export default function setup(): void {
  const url = process.env.DATABASE_URL ?? "";
  const database = new URL(url).pathname.replace(/^\//, "");
  if (!/[-_]test$/.test(database)) {
    throw new Error(
      `Refusing to run e2e tests against "${database}". The database name must end with -test or _test.`,
    );
  }
  execFileSync(
    "pnpm",
    ["--filter", "api", "exec", "prisma", "migrate", "deploy", "--schema", "prisma"],
    {
      env: { ...process.env, DATABASE_URL: url },
      stdio: "inherit",
    },
  );
}
