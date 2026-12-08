-- CreateEnum
CREATE TYPE "SdkKeyType" AS ENUM ('CLIENT', 'SERVER');

-- CreateTable
CREATE TABLE "SdkKey" (
    "id" TEXT NOT NULL,
    "keyId" TEXT NOT NULL,
    "environmentId" TEXT NOT NULL,
    "type" "SdkKeyType" NOT NULL,
    "label" TEXT,
    "secret" TEXT,
    "secretHash" TEXT,
    "secretHint" TEXT NOT NULL,
    "allowedOrigins" TEXT[],
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3),
    "usedFromBrowserAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SdkKey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SdkKeyAuditEvent" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "environmentId" TEXT NOT NULL,
    "keyId" TEXT NOT NULL,
    "type" "SdkKeyType" NOT NULL,
    "action" TEXT NOT NULL,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SdkKeyAuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SdkKey_keyId_key" ON "SdkKey"("keyId");

-- CreateIndex
CREATE INDEX "SdkKey_environmentId_idx" ON "SdkKey"("environmentId");

-- CreateIndex
CREATE INDEX "SdkKeyAuditEvent_organizationId_createdAt_idx" ON "SdkKeyAuditEvent"("organizationId", "createdAt");

-- AddForeignKey
ALTER TABLE "SdkKey" ADD CONSTRAINT "SdkKey_environmentId_fkey" FOREIGN KEY ("environmentId") REFERENCES "Environment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SdkKey" ADD CONSTRAINT "SdkKey_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SdkKeyAuditEvent" ADD CONSTRAINT "SdkKeyAuditEvent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SdkKeyAuditEvent" ADD CONSTRAINT "SdkKeyAuditEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE FUNCTION pg_temp.generate_sdk_key_id() RETURNS TEXT
LANGUAGE sql VOLATILE AS $$
  SELECT string_agg(
    substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', 1 + floor(random() * 62)::int, 1),
    ''
  )
  FROM generate_series(1, 12)
$$;

-- 32 random bytes from two UUIDs, encoded as base64url without padding (43 characters).
CREATE FUNCTION pg_temp.generate_sdk_key_secret() RETURNS TEXT
LANGUAGE sql VOLATILE AS $$
  SELECT translate(
    rtrim(encode(decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex'), 'base64'), '='),
    '+/',
    '-_'
  )
$$;

-- One client key for every existing environment. The old FeatureToggleSdkKey table is left as is
-- for the deprecated public routes.
CREATE TEMP TABLE "NewSdkKeySecret" AS
SELECT gen_random_uuid()::text AS "id", e."id" AS "environmentId", pg_temp.generate_sdk_key_secret() AS "secret"
FROM "Environment" e;

INSERT INTO "SdkKey" ("id", "keyId", "environmentId", "type", "secret", "secretHint", "allowedOrigins")
SELECT n."id", pg_temp.generate_sdk_key_id(), n."environmentId", 'CLIENT', n."secret", right(n."secret", 4), ARRAY[]::TEXT[]
FROM "NewSdkKeySecret" n;
