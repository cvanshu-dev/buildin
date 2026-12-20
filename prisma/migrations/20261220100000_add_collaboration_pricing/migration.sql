-- Add the pricing snapshot used by the managed-collaboration operations dashboard.
-- This table is additive and preserves all existing collaboration records.

CREATE TABLE "CollaborationPricing" (
    "id" TEXT NOT NULL,
    "collaborationId" TEXT NOT NULL,
    "creatorCompensation" INTEGER NOT NULL,
    "brandPlatformFee" INTEGER NOT NULL,
    "creatorPlatformFee" INTEGER NOT NULL DEFAULT 0,
    "managementFee" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "feeRateBasisPoints" INTEGER NOT NULL DEFAULT 500,
    "managementFeeNote" TEXT,
    "calculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CollaborationPricing_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CollaborationPricing_collaborationId_key"
ON "CollaborationPricing"("collaborationId");

CREATE INDEX "CollaborationPricing_calculatedAt_idx"
ON "CollaborationPricing"("calculatedAt");

ALTER TABLE "CollaborationPricing"
ADD CONSTRAINT "CollaborationPricing_collaborationId_fkey"
FOREIGN KEY ("collaborationId")
REFERENCES "Collaboration"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
