ALTER TABLE "Campaign"
ADD COLUMN "promotionType" TEXT,
ADD COLUMN "promotionTarget" TEXT,
ADD COLUMN "promotionName" TEXT,
ADD COLUMN "campaignLocationType" TEXT,
ADD COLUMN "creatorCategories" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "creatorType" TEXT,
ADD COLUMN "audienceLocation" TEXT,
ADD COLUMN "contentFormats" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN "deliverableQuantities" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN "compensationType" TEXT,
ADD COLUMN "productValue" INTEGER,
ADD COLUMN "productDeliveryRequired" BOOLEAN,
ADD COLUMN "totalBudget" INTEGER;
