-- CreateEnum
CREATE TYPE "LedgerAccountType" AS ENUM (
    'BANK',
    'CASH',
    'ACCOUNTS_RECEIVABLE',
    'ACCOUNTS_PAYABLE',
    'EXPENSE',
    'INCOME',
    'ASSET',
    'LIABILITY',
    'EQUITY',
    'OTHER'
);

-- AlterTable
ALTER TABLE "FinancialRecord"
ADD COLUMN "ledgerAccountCode" TEXT,
ADD COLUMN "ledgerAccountName" TEXT,
ADD COLUMN "ledgerAccountType" "LedgerAccountType";