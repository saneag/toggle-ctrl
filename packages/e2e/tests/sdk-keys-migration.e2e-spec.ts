import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const migrationsDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../apps/api/prisma/migrations",
);
const sdkKeysMigration = "20261220030100_add_sdk_keys";
const adminUrl = new URL(process.env.DATABASE_URL!);
const scratchName = `${adminUrl.pathname.replace(/^\//, "")}_sdk_keys_migration_test`;
const scratchUrl = new URL(adminUrl);
scratchUrl.pathname = `/${scratchName}`;
adminUrl.pathname = "/postgres";

function psql(url: URL, args: string[]): string {
  return execFileSync("psql", [url.toString(), "-v", "ON_ERROR_STOP=1", "-X", "-q", ...args], {
    encoding: "utf8",
  }).trim();
}

function query(sql: string): string[][] {
  const output = psql(scratchUrl, ["-tA", "-F", "|", "-c", sql]);
  return output ? output.split("\n").map((row) => row.split("|")) : [];
}

describe("SDK keys migration", () => {
  beforeAll(() => {
    psql(adminUrl, ["-c", `DROP DATABASE IF EXISTS "${scratchName}"`]);
    psql(adminUrl, ["-c", `CREATE DATABASE "${scratchName}"`]);
    const earlier = readdirSync(migrationsDir)
      .filter((name) => /^\d+_/.test(name) && name < sdkKeysMigration)
      .sort();
    for (const name of earlier) {
      psql(scratchUrl, ["-f", join(migrationsDir, name, "migration.sql")]);
    }
    psql(scratchUrl, [
      "-c",
      `INSERT INTO "Organization" ("id","name") VALUES ('o1','One'),('o2','Two');
       INSERT INTO "FeatureToggleSdkKey" ("id","organizationId","key") VALUES ('k1','o1','tc_live_legacy');
       INSERT INTO "Environment" ("id","publicId","organizationId","name","position")
       VALUES ('e1','pub000000001','o1','Development',0),('e2','pub000000002','o1','Production',1),
              ('e3','pub000000003','o2','Production',0);`,
    ]);
    psql(scratchUrl, ["-f", join(migrationsDir, sdkKeysMigration, "migration.sql")]);
  });

  afterAll(() => {
    psql(adminUrl, ["-c", `DROP DATABASE IF EXISTS "${scratchName}"`]);
  });

  it("creates one client key for every environment", () => {
    const rows = query(
      `SELECT "environmentId","type","secretHash" IS NULL,"revokedAt" IS NULL,"expiresAt" IS NULL
       FROM "SdkKey" ORDER BY "environmentId"`,
    );
    expect(rows.map((row) => row.join("|"))).toEqual([
      "e1|CLIENT|t|t|t",
      "e2|CLIENT|t|t|t",
      "e3|CLIENT|t|t|t",
    ]);
  });

  it("generates keys in the documented format with unique ids", () => {
    const rows = query(`SELECT "keyId","secret","secretHint" FROM "SdkKey"`);
    for (const [keyId, secret, hint] of rows) {
      expect(keyId).toMatch(/^[0-9A-Za-z]{12}$/);
      expect(secret).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(hint).toBe(secret!.slice(-4));
    }
    expect(new Set(rows.map((row) => row[0])).size).toBe(3);
    expect(new Set(rows.map((row) => row[1])).size).toBe(3);
  });

  it("keeps the legacy workspace key for the deprecated routes", () => {
    expect(query(`SELECT "key" FROM "FeatureToggleSdkKey"`)).toEqual([["tc_live_legacy"]]);
  });
});
