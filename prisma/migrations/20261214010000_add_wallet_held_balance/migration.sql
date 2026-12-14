ALTER TABLE "Wallet" ADD COLUMN "heldBalance" INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX "WalletTransaction_walletId_collaborationId_type_direction_key" ON "WalletTransaction"("walletId","collaborationId","type","direction");
