-- Add cancellation and voiding statuses.
ALTER TYPE "FinancialImportStatus" ADD VALUE 'CANCELLED';
ALTER TYPE "FinancialImportStatus" ADD VALUE 'VOIDED';

-- Add voiding metadata to financial records.
ALTER TABLE "FinancialRecord"
ADD COLUMN "isVoided" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "voidReason" TEXT,
ADD COLUMN "voidedAt" TIMESTAMPTZ(6),
ADD COLUMN "voidedByUserId" UUID;

-- Replace the existing financial record index.
DROP INDEX "FinancialRecord_firmId_clientId_recordType_transactionDate_idx";

CREATE INDEX "FinancialRecord_firmId_clientId_isVoided_transactionDate_idx"
ON "FinancialRecord"("firmId", "clientId", "isVoided", "transactionDate");

-- Link the user who voided the financial record.
ALTER TABLE "FinancialRecord"
ADD CONSTRAINT "FinancialRecord_voidedByUserId_fkey"
FOREIGN KEY ("voidedByUserId")
REFERENCES "User"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;