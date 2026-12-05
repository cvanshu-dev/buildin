ALTER TABLE "SocialAccount"
  ADD COLUMN "source" TEXT NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN "instagramUserId" TEXT,
  ADD COLUMN "instagramAccessToken" TEXT,
  ADD COLUMN "instagramTokenExpiresAt" TIMESTAMP(3);
