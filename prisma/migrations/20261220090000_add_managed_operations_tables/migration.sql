-- Restore missing operations tables without modifying existing data.

CREATE TABLE "CollaborationAssignment" (
    "id" TEXT NOT NULL,
    "collaborationId" TEXT NOT NULL,
    "managerId" TEXT NOT NULL,
    "assignedById" TEXT NOT NULL,
    "notes" VARCHAR(2000),
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CollaborationAssignment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CampaignTask" (
    "id" TEXT NOT NULL,
    "collaborationId" TEXT NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "description" VARCHAR(2000),
    "status" TEXT NOT NULL DEFAULT 'TODO',
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "dueAt" TIMESTAMP(3),
    "assigneeId" TEXT,
    "createdById" TEXT NOT NULL,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CampaignTask_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CollaborationAssignment_collaborationId_key"
ON "CollaborationAssignment"("collaborationId");

CREATE INDEX "CollaborationAssignment_managerId_updatedAt_idx"
ON "CollaborationAssignment"("managerId", "updatedAt");

CREATE INDEX "CampaignTask_collaborationId_status_dueAt_idx"
ON "CampaignTask"("collaborationId", "status", "dueAt");

CREATE INDEX "CampaignTask_assigneeId_status_dueAt_idx"
ON "CampaignTask"("assigneeId", "status", "dueAt");

ALTER TABLE "CollaborationAssignment"
ADD CONSTRAINT "CollaborationAssignment_collaborationId_fkey"
FOREIGN KEY ("collaborationId")
REFERENCES "Collaboration"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CollaborationAssignment"
ADD CONSTRAINT "CollaborationAssignment_managerId_fkey"
FOREIGN KEY ("managerId")
REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CampaignTask"
ADD CONSTRAINT "CampaignTask_collaborationId_fkey"
FOREIGN KEY ("collaborationId")
REFERENCES "Collaboration"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CampaignTask"
ADD CONSTRAINT "CampaignTask_assigneeId_fkey"
FOREIGN KEY ("assigneeId")
REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CampaignTask"
ADD CONSTRAINT "CampaignTask_createdById_fkey"
FOREIGN KEY ("createdById")
REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
