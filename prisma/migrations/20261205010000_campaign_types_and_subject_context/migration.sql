ALTER TABLE "Campaign"
  ADD COLUMN "campaignType" TEXT NOT NULL DEFAULT 'PRODUCT',
  ADD COLUMN "subjectName" TEXT,
  ADD COLUMN "subjectUrl" TEXT,
  ADD COLUMN "subjectDescription" TEXT,
  ADD COLUMN "subjectValue" INTEGER;
