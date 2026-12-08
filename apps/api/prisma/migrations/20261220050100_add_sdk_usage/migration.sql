-- CreateTable
CREATE TABLE "SdkUsageDaily" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "environmentId" TEXT,
    "sdkKeyId" TEXT,
    "date" DATE NOT NULL,
    "requests" INTEGER NOT NULL DEFAULT 0,
    "rateLimited" INTEGER NOT NULL DEFAULT 0,
    "rejected" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SdkUsageDaily_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UsageQuotaNotice" (
    "organizationId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "threshold" INTEGER NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UsageQuotaNotice_pkey" PRIMARY KEY ("organizationId","month","threshold")
);

-- CreateIndex
CREATE INDEX "SdkUsageDaily_organizationId_date_idx" ON "SdkUsageDaily"("organizationId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "SdkUsageDaily_sdkKeyId_date_key" ON "SdkUsageDaily"("sdkKeyId", "date");

-- AddForeignKey
ALTER TABLE "SdkUsageDaily" ADD CONSTRAINT "SdkUsageDaily_environmentId_fkey" FOREIGN KEY ("environmentId") REFERENCES "Environment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SdkUsageDaily" ADD CONSTRAINT "SdkUsageDaily_sdkKeyId_fkey" FOREIGN KEY ("sdkKeyId") REFERENCES "SdkKey"("id") ON DELETE SET NULL ON UPDATE CASCADE;

