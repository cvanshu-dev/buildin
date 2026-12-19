-- Repair wallet schema drift safely.
-- The previous wallet migration is recorded as applied in some databases,
-- even when heldBalance and its unique transaction index are absent.
ALTER TABLE "Wallet"
ADD COLUMN IF NOT EXISTS "heldBalance" INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS
"WalletTransaction_walletId_collaborationId_type_direction_key"
ON "WalletTransaction"("walletId", "collaborationId", "type", "direction");
