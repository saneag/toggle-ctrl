CREATE TABLE "Environment" (
    "id" TEXT NOT NULL,
    "publicId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "isProtected" BOOLEAN NOT NULL DEFAULT false,
    "rulesVersion" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Environment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FeatureToggleEnvironmentState" (
    "featureToggleId" TEXT NOT NULL,
    "environmentId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "targeting" JSONB,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedById" TEXT,
    CONSTRAINT "FeatureToggleEnvironmentState_pkey" PRIMARY KEY ("featureToggleId", "environmentId")
);

ALTER TABLE "FeatureToggleAuditEvent" ADD COLUMN "environmentId" TEXT;

CREATE UNIQUE INDEX "Environment_publicId_key" ON "Environment"("publicId");
CREATE INDEX "Environment_organizationId_position_idx" ON "Environment"("organizationId", "position");
CREATE UNIQUE INDEX "Environment_name_key" ON "Environment"("organizationId", LOWER("name"));
CREATE INDEX "FeatureToggleEnvironmentState_environmentId_idx" ON "FeatureToggleEnvironmentState"("environmentId");
CREATE INDEX "FeatureToggleAuditEvent_environmentId_idx" ON "FeatureToggleAuditEvent"("environmentId");

ALTER TABLE "Environment" ADD CONSTRAINT "Environment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeatureToggleEnvironmentState" ADD CONSTRAINT "FeatureToggleEnvironmentState_featureToggleId_fkey" FOREIGN KEY ("featureToggleId") REFERENCES "FeatureToggle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeatureToggleEnvironmentState" ADD CONSTRAINT "FeatureToggleEnvironmentState_environmentId_fkey" FOREIGN KEY ("environmentId") REFERENCES "Environment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeatureToggleEnvironmentState" ADD CONSTRAINT "FeatureToggleEnvironmentState_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FeatureToggleAuditEvent" ADD CONSTRAINT "FeatureToggleAuditEvent_environmentId_fkey" FOREIGN KEY ("environmentId") REFERENCES "Environment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE FUNCTION pg_temp.generate_environment_public_id() RETURNS TEXT
LANGUAGE sql VOLATILE AS $$
  SELECT string_agg(
    substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', 1 + floor(random() * 62)::int, 1),
    ''
  )
  FROM generate_series(1, 12)
$$;

-- Development (open) and Production (protected) for every existing workspace.
INSERT INTO "Environment" ("id", "publicId", "organizationId", "name", "position", "isProtected")
SELECT gen_random_uuid()::text, pg_temp.generate_environment_public_id(), o."id", e."name", e."position", e."isProtected"
FROM "Organization" o
CROSS JOIN (VALUES ('Development', 0, false), ('Production', 1, true)) AS e("name", "position", "isProtected");

-- Both environments copy today's values so behavior does not change.
INSERT INTO "FeatureToggleEnvironmentState" ("featureToggleId", "environmentId", "enabled", "targeting", "updatedById")
SELECT t."id", env."id", t."enabled", t."targeting", t."updatedById"
FROM "FeatureToggle" t
JOIN "Environment" env ON env."organizationId" = t."organizationId";

ALTER TABLE "FeatureToggle" DROP COLUMN "enabled";
ALTER TABLE "FeatureToggle" DROP COLUMN "targeting";
