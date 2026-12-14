CREATE TABLE "ApplicationOffer" (
  "id" TEXT NOT NULL,
  "applicationId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "proposedById" TEXT NOT NULL,
  "proposedByRole" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "deliverables" JSONB NOT NULL,
  "deadline" TIMESTAMP(3),
  "revisions" INTEGER NOT NULL DEFAULT 1,
  "usageRights" TEXT,
  "notes" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "respondedById" TEXT,
  "respondedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApplicationOffer_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ApplicationOffer_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "CampaignApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ApplicationOffer_applicationId_version_key" ON "ApplicationOffer"("applicationId", "version");
CREATE INDEX "ApplicationOffer_applicationId_createdAt_idx" ON "ApplicationOffer"("applicationId", "createdAt");
CREATE INDEX "ApplicationOffer_status_createdAt_idx" ON "ApplicationOffer"("status", "createdAt");
