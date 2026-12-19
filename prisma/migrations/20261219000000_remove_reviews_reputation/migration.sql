-- Remove the reviews and reputation feature completely.
-- Preserve collaboration disputes, verification reviews, deliverable approvals, and their history.
DELETE FROM "Notification" WHERE "type" IN ('REVIEW_RECEIVED', 'REVIEW_REPORTED');
DELETE FROM "AuditLog" WHERE "action" IN ('REVIEW_CREATED', 'REVIEW_REPORTED') OR "entityType" IN ('Review', 'ReviewReport');
DROP TABLE IF EXISTS "ReviewReport";
DROP TABLE IF EXISTS "Review";
