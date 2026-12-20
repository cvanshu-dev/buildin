-- Repair managed-operations tables if an earlier migration was recorded
-- as applied against a database that did not actually receive the DDL.
-- All statements are idempotent and preserve existing rows.

CREATE TABLE IF NOT EXISTS "CampaignLogistics" (
    "id" TEXT NOT NULL,
    "collaborationId" TEXT NOT NULL,
    "shootLocation" VARCHAR(1000),
    "locationContactName" VARCHAR(160),
    "locationContactPhone" VARCHAR(40),
    "shootAt" TIMESTAMP(3),
    "productRequired" BOOLEAN NOT NULL DEFAULT false,
    "productDescription" VARCHAR(1000),
    "courierName" VARCHAR(120),
    "trackingReference" VARCHAR(180),
    "shipmentStatus" TEXT NOT NULL DEFAULT 'NOT_REQUIRED',
    "deliveredAt" TIMESTAMP(3),
    "instructions" VARCHAR(3000),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CampaignLogistics_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CampaignLogistics_collaborationId_key"
ON "CampaignLogistics"("collaborationId");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'CampaignLogistics_collaborationId_fkey'
          AND conrelid = '"CampaignLogistics"'::regclass
    ) THEN
        ALTER TABLE "CampaignLogistics"
        ADD CONSTRAINT "CampaignLogistics_collaborationId_fkey"
        FOREIGN KEY ("collaborationId")
        REFERENCES "Collaboration"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS "CampaignSupportTicket" (
    "id" TEXT NOT NULL,
    "collaborationId" TEXT NOT NULL,
    "openedById" TEXT NOT NULL,
    "assignedToId" TEXT,
    "audience" TEXT NOT NULL DEFAULT 'STAFF_ONLY',
    "category" TEXT NOT NULL,
    "subject" VARCHAR(180) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CampaignSupportTicket_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CampaignSupportTicket_collaborationId_status_updatedAt_idx"
ON "CampaignSupportTicket"("collaborationId", "status", "updatedAt");

CREATE INDEX IF NOT EXISTS "CampaignSupportTicket_assignedToId_status_priority_idx"
ON "CampaignSupportTicket"("assignedToId", "status", "priority");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'CampaignSupportTicket_collaborationId_fkey'
          AND conrelid = '"CampaignSupportTicket"'::regclass
    ) THEN
        ALTER TABLE "CampaignSupportTicket"
        ADD CONSTRAINT "CampaignSupportTicket_collaborationId_fkey"
        FOREIGN KEY ("collaborationId")
        REFERENCES "Collaboration"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS "CampaignSupportMessage" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "body" VARCHAR(4000) NOT NULL,
    "internal" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CampaignSupportMessage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CampaignSupportMessage_ticketId_createdAt_idx"
ON "CampaignSupportMessage"("ticketId", "createdAt");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'CampaignSupportMessage_ticketId_fkey'
          AND conrelid = '"CampaignSupportMessage"'::regclass
    ) THEN
        ALTER TABLE "CampaignSupportMessage"
        ADD CONSTRAINT "CampaignSupportMessage_ticketId_fkey"
        FOREIGN KEY ("ticketId")
        REFERENCES "CampaignSupportTicket"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'CampaignSupportMessage_senderId_fkey'
          AND conrelid = '"CampaignSupportMessage"'::regclass
    ) THEN
        ALTER TABLE "CampaignSupportMessage"
        ADD CONSTRAINT "CampaignSupportMessage_senderId_fkey"
        FOREIGN KEY ("senderId")
        REFERENCES "User"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;
