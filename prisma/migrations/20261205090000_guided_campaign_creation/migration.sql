ALTER TABLE "Campaign"
  ALTER COLUMN "brief" DROP NOT NULL,
  ADD COLUMN "productType" TEXT,
  ADD COLUMN "productName" TEXT,
  ADD COLUMN "productUrl" TEXT,
  ADD COLUMN "productDescription" VARCHAR(500),
  ADD COLUMN "productValue" INTEGER,
  ADD COLUMN "creatorTypes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "instagramMinFollowers" INTEGER,
  ADD COLUMN "youtubeMinFollowers" INTEGER;
