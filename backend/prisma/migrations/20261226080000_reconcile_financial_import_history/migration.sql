-- CreateEnum
CREATE TYPE "public"."FinancialImportSource" AS ENUM ('BANK_STATEMENT', 'LEDGER');

-- CreateEnum
CREATE TYPE "public"."FinancialImportStatus" AS ENUM ('UPLOADED', 'VALIDATING', 'READY', 'IMPORTED', 'PARTIALLY_IMPORTED', 'FAILED');

-- CreateEnum
CREATE TYPE "public"."MatchMethod" AS ENUM ('EXACT_REFERENCE', 'EXACT_AMOUNT_DATE', 'AMOUNT_DATE_WINDOW', 'FUZZY_DESCRIPTION', 'MANUAL');

-- CreateEnum
CREATE TYPE "public"."ReconciliationExceptionStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "public"."ReconciliationExceptionType" AS ENUM ('MISSING_IN_LEDGER', 'MISSING_IN_BANK', 'AMOUNT_MISMATCH', 'DATE_MISMATCH', 'DUPLICATE_TRANSACTION', 'REFERENCE_MISMATCH', 'OTHER');

-- CreateEnum
CREATE TYPE "public"."TransactionDirection" AS ENUM ('DEBIT', 'CREDIT');

-- DropIndex
DROP INDEX "public"."FinancialRecord_firmId_recordType_idx";

-- DropIndex
DROP INDEX "public"."ReconciliationRun_firmId_clientId_idx";

-- AlterTable
ALTER TABLE "public"."FinancialRecord" ADD COLUMN     "direction" "public"."TransactionDirection",
ADD COLUMN     "importBatchId" UUID,
ADD COLUMN     "importRowNumber" INTEGER,
ADD COLUMN     "rawData" JSONB;

-- AlterTable
ALTER TABLE "public"."ReconciliationMatch" ADD COLUMN     "matchMethod" "public"."MatchMethod" NOT NULL DEFAULT 'EXACT_AMOUNT_DATE',
ADD COLUMN     "resolutionNote" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMPTZ(6),
ADD COLUMN     "reviewedByUserId" UUID,
ALTER COLUMN "status" SET DEFAULT 'REVIEW_REQUIRED';

-- AlterTable
ALTER TABLE "public"."ReconciliationRun" ADD COLUMN     "startedByUserId" UUID,
ADD COLUMN     "statementPeriodEnd" DATE,
ADD COLUMN     "statementPeriodStart" DATE;

-- CreateTable
CREATE TABLE "public"."FinancialImportBatch" (
    "id" UUID NOT NULL,
    "firmId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "uploadedByUserId" UUID,
    "fileName" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "checksum" TEXT NOT NULL,
    "fileSize" BIGINT NOT NULL,
    "sourceType" "public"."FinancialImportSource" NOT NULL,
    "status" "public"."FinancialImportStatus" NOT NULL DEFAULT 'UPLOADED',
    "totalRows" INTEGER NOT NULL DEFAULT 0,
    "importedRows" INTEGER NOT NULL DEFAULT 0,
    "rejectedRows" INTEGER NOT NULL DEFAULT 0,
    "errorSummary" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(6),

    CONSTRAINT "FinancialImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ReconciliationException" (
    "id" UUID NOT NULL,
    "firmId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "runId" UUID,
    "bankRecordId" UUID,
    "ledgerRecordId" UUID,
    "exceptionType" "public"."ReconciliationExceptionType" NOT NULL,
    "status" "public"."ReconciliationExceptionStatus" NOT NULL DEFAULT 'OPEN',
    "title" TEXT NOT NULL,
    "description" TEXT,
    "assignedToUserId" UUID,
    "resolvedByUserId" UUID,
    "resolutionNote" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "resolvedAt" TIMESTAMPTZ(6),

    CONSTRAINT "ReconciliationException_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FinancialImportBatch_firmId_checksum_key" ON "public"."FinancialImportBatch"("firmId" ASC, "checksum" ASC);

-- CreateIndex
CREATE INDEX "FinancialImportBatch_firmId_clientId_createdAt_idx" ON "public"."FinancialImportBatch"("firmId" ASC, "clientId" ASC, "createdAt" ASC);

-- CreateIndex
CREATE INDEX "FinancialImportBatch_firmId_status_idx" ON "public"."FinancialImportBatch"("firmId" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "FinancialImportBatch_uploadedByUserId_idx" ON "public"."FinancialImportBatch"("uploadedByUserId" ASC);

-- CreateIndex
CREATE INDEX "ReconciliationException_assignedToUserId_idx" ON "public"."ReconciliationException"("assignedToUserId" ASC);

-- CreateIndex
CREATE INDEX "ReconciliationException_firmId_clientId_status_idx" ON "public"."ReconciliationException"("firmId" ASC, "clientId" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "ReconciliationException_firmId_exceptionType_idx" ON "public"."ReconciliationException"("firmId" ASC, "exceptionType" ASC);

-- CreateIndex
CREATE INDEX "ReconciliationException_runId_idx" ON "public"."ReconciliationException"("runId" ASC);

-- CreateIndex
CREATE INDEX "FinancialRecord_externalReference_idx" ON "public"."FinancialRecord"("externalReference" ASC);

-- CreateIndex
CREATE INDEX "FinancialRecord_firmId_clientId_recordType_transactionDate_idx" ON "public"."FinancialRecord"("firmId" ASC, "clientId" ASC, "recordType" ASC, "transactionDate" ASC);

-- CreateIndex
CREATE INDEX "FinancialRecord_importBatchId_idx" ON "public"."FinancialRecord"("importBatchId" ASC);

-- CreateIndex
CREATE INDEX "ReconciliationMatch_reviewedByUserId_idx" ON "public"."ReconciliationMatch"("reviewedByUserId" ASC);

-- CreateIndex
CREATE INDEX "ReconciliationRun_firmId_clientId_createdAt_idx" ON "public"."ReconciliationRun"("firmId" ASC, "clientId" ASC, "createdAt" ASC);

-- CreateIndex
CREATE INDEX "ReconciliationRun_startedByUserId_idx" ON "public"."ReconciliationRun"("startedByUserId" ASC);

-- AddForeignKey
ALTER TABLE "public"."FinancialImportBatch" ADD CONSTRAINT "FinancialImportBatch_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "public"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."FinancialImportBatch" ADD CONSTRAINT "FinancialImportBatch_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "public"."Firm"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."FinancialImportBatch" ADD CONSTRAINT "FinancialImportBatch_uploadedByUserId_fkey" FOREIGN KEY ("uploadedByUserId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."FinancialRecord" ADD CONSTRAINT "FinancialRecord_importBatchId_fkey" FOREIGN KEY ("importBatchId") REFERENCES "public"."FinancialImportBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ReconciliationException" ADD CONSTRAINT "ReconciliationException_assignedToUserId_fkey" FOREIGN KEY ("assignedToUserId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ReconciliationException" ADD CONSTRAINT "ReconciliationException_bankRecordId_fkey" FOREIGN KEY ("bankRecordId") REFERENCES "public"."FinancialRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ReconciliationException" ADD CONSTRAINT "ReconciliationException_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "public"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ReconciliationException" ADD CONSTRAINT "ReconciliationException_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "public"."Firm"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ReconciliationException" ADD CONSTRAINT "ReconciliationException_ledgerRecordId_fkey" FOREIGN KEY ("ledgerRecordId") REFERENCES "public"."FinancialRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ReconciliationException" ADD CONSTRAINT "ReconciliationException_resolvedByUserId_fkey" FOREIGN KEY ("resolvedByUserId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ReconciliationException" ADD CONSTRAINT "ReconciliationException_runId_fkey" FOREIGN KEY ("runId") REFERENCES "public"."ReconciliationRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ReconciliationMatch" ADD CONSTRAINT "ReconciliationMatch_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ReconciliationRun" ADD CONSTRAINT "ReconciliationRun_startedByUserId_fkey" FOREIGN KEY ("startedByUserId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
