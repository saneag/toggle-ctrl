import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const migrationsDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../apps/api/prisma/migrations",
);
const environmentsMigration = "20261220010100_add_environments";
const adminUrl = new URL(process.env.DATABASE_URL!);
const scratchName = `${adminUrl.pathname.replace(/^\//, "")}_migration_test`;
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

function applyMigration(name: string): void {
  psql(scratchUrl, ["-f", join(migrationsDir, name, "migration.sql")]);
}

describe("environments migration", () => {
  beforeAll(() => {
    psql(adminUrl, ["-c", `DROP DATABASE IF EXISTS "${scratchName}"`]);
    psql(adminUrl, ["-c", `CREATE DATABASE "${scratchName}"`]);
    const earlier = readdirSync(migrationsDir)
      .filter((name) => /^\d+_/.test(name) && name < environmentsMigration)
      .sort();
    for (const name of earlier) applyMigration(name);
    psql(scratchUrl, [
      "-c",
      `INSERT INTO "User" ("id","email","name") VALUES ('u1','a@example.com','A');
       INSERT INTO "Organization" ("id","name") VALUES ('o1','One'),('o2','Two');
       INSERT INTO "FeatureToggle" ("id","organizationId","name","enabled","targeting","createdById","updatedById","archivedAt")
       VALUES
        ('t1','o1','on-flag',true,'{"defaultRollout":25}','u1','u1',NULL),
        ('t2','o1','off-flag',false,NULL,'u1','u1',NULL),
        ('t3','o2','archived-flag',false,NULL,'u1','u1',now());
       INSERT INTO "FeatureToggleAuditEvent" ("id","featureToggleId","actorId","action")
       VALUES ('e1','t1','u1','CREATE');`,
    ]);
    applyMigration(environmentsMigration);
  });

  afterAll(() => {
    psql(adminUrl, ["-c", `DROP DATABASE IF EXISTS "${scratchName}"`]);
  });

  it("creates Development and Production for every workspace", () => {
    const rows = query(
      `SELECT "organizationId","name","position","isProtected","rulesVersion","publicId"
       FROM "Environment" ORDER BY "organizationId","position"`,
    );
    expect(rows.map((row) => row.slice(0, 5).join("|"))).toEqual([
      "o1|Development|0|f|1",
      "o1|Production|1|t|1",
      "o2|Development|0|f|1",
      "o2|Production|1|t|1",
    ]);
    const publicIds = rows.map((row) => row[5]!);
    expect(publicIds.every((id) => /^[0-9A-Za-z]{12}$/.test(id))).toBe(true);
    expect(new Set(publicIds).size).toBe(4);
  });

  it("copies the old state and targeting into both environments", () => {
    const rows = query(
      `SELECT s."featureToggleId", e."name", s."enabled", COALESCE(s."targeting"::text, '')
       FROM "FeatureToggleEnvironmentState" s JOIN "Environment" e ON e."id" = s."environmentId"
       ORDER BY 1, 2`,
    );
    expect(rows.map((row) => row.join("|"))).toEqual([
      't1|Development|t|{"defaultRollout": 25}',
      't1|Production|t|{"defaultRollout": 25}',
      "t2|Development|f|",
      "t2|Production|f|",
      "t3|Development|f|",
      "t3|Production|f|",
    ]);
  });

  it("drops the old columns and keeps existing audit events workspace-wide", () => {
    expect(
      query(
        `SELECT column_name FROM information_schema.columns
         WHERE table_name = 'FeatureToggle' AND column_name IN ('enabled','targeting')`,
      ),
    ).toEqual([]);
    expect(query(`SELECT "environmentId" IS NULL FROM "FeatureToggleAuditEvent"`)).toEqual([["t"]]);
  });

  it("rejects duplicate environment names case-insensitively", () => {
    expect(() =>
      psql(scratchUrl, [
        "-c",
        `INSERT INTO "Environment" ("id","publicId","organizationId","name","position")
         VALUES ('x','abcdefghijkl','o1','production',2)`,
      ]),
    ).toThrow();
  });
});
