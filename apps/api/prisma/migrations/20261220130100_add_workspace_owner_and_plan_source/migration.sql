-- CreateEnum
CREATE TYPE "PlanSource" AS ENUM ('DEFAULT', 'MANUAL', 'SUBSCRIPTION');

-- AlterTable
ALTER TABLE "User" ADD COLUMN "planSource" "PlanSource" NOT NULL DEFAULT 'DEFAULT';

-- Plans that exist today were set by hand, so billing must not override them.
UPDATE "User" SET "planSource" = 'MANUAL' WHERE "plan" = 'PRO';

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN "ownerId" TEXT;

-- The owner is the earliest-created admin, then the earliest member, then the earliest user.
UPDATE "Organization" o SET "ownerId" = COALESCE(
  (SELECT m."userId" FROM "Membership" m
    WHERE m."organizationId" = o."id" AND m."role" = 'ADMIN'
    ORDER BY m."createdAt" ASC, m."userId" ASC LIMIT 1),
  (SELECT m."userId" FROM "Membership" m
    WHERE m."organizationId" = o."id"
    ORDER BY m."createdAt" ASC, m."userId" ASC LIMIT 1),
  (SELECT u."id" FROM "User" u ORDER BY u."createdAt" ASC, u."id" ASC LIMIT 1)
);

-- AlterTable
ALTER TABLE "Organization" ALTER COLUMN "ownerId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "Organization_ownerId_idx" ON "Organization"("ownerId");

-- AddForeignKey
ALTER TABLE "Organization" ADD CONSTRAINT "Organization_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
