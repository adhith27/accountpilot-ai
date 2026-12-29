import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

import { parse } from "csv-parse/sync";
import { prisma } from "../config/database.js";

const STORAGE_ROOT = path.resolve(process.cwd(), "storage/financial-imports");

const REQUIRED_HEADERS = [
  "date",
  "description",
  "reference",
  "debit",
  "credit",
];

const OPTIONAL_HEADERS = [
  "ledgeraccountname",
  "ledgeraccountcode",
  "ledgeraccounttype",
];

const ALLOWED_LEDGER_ACCOUNT_TYPES = new Set([
  "BANK",
  "CASH",
  "ACCOUNTS_RECEIVABLE",
  "ACCOUNTS_PAYABLE",
  "EXPENSE",
  "INCOME",
  "ASSET",
  "LIABILITY",
  "EQUITY",
  "OTHER",
]);

function appError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// Convert a date into a validated JavaScript Date.
function parseTransactionDate(value) {
  const input = String(value ?? "").trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) {
    return null;
  }

  const [year, month, day] = input.split("-").map(Number);

  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

// Validate non-negative INR amounts with at most two decimal places.
function parseAmount(value) {
  const input = String(value ?? "").trim();

  if (!/^\d+(\.\d{1,2})?$/.test(input)) {
    return null;
  }

  const integerPart = input.split(".")[0];
  const significantIntegerPart = integerPart.replace(/^0+/, "") || "0";

  // Decimal(18,2) supports up to 16 integer digits.
  if (significantIntegerPart.length > 16) {
    return null;
  }

  return input;
}
// Parse and validate the standardized CSV structure.
// Parse and validate the standardized CSV structure.
function parseFinancialCsv(buffer) {
  let csvText;

  try {
    csvText = new TextDecoder("utf-8", {
      fatal: true,
    }).decode(buffer);
  } catch {
    throw appError("Invalid UTF-8 CSV encoding.", 400);
  }

  let rows;

  try {
    rows = parse(csvText, {
      bom: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: false,
      max_record_size: 1024 * 1024,
    });
  } catch {
    throw appError("The financial CSV is malformed.", 400);
  }

  if (!rows.length) {
    throw appError("The CSV file is empty.", 400);
  }

  const headers = rows[0].map((header) =>
    String(header ?? "")
      .trim()
      .toLowerCase(),
  );

  const allowedHeaders = [...REQUIRED_HEADERS, ...OPTIONAL_HEADERS];

  if (
    REQUIRED_HEADERS.some((header) => !headers.includes(header)) ||
    headers.some((header) => !allowedHeaders.includes(header)) ||
    new Set(headers).size !== headers.length
  ) {
    throw appError(
      "Invalid CSV headers. Required: Date, Description, Reference, Debit, Credit. Optional: LedgerAccountName, LedgerAccountCode, LedgerAccountType.",
      400,
    );
  }

  const headerIndex = Object.fromEntries(
    headers.map((header, index) => [header, index]),
  );

  return rows.slice(1).map((row, index) => ({
    rowNumber: index + 2,

    date: row[headerIndex.date],
    description: row[headerIndex.description],
    reference: row[headerIndex.reference],
    debit: row[headerIndex.debit],
    credit: row[headerIndex.credit],

    ledgerAccountName:
      headerIndex.ledgeraccountname !== undefined
        ? row[headerIndex.ledgeraccountname]
        : "",

    ledgerAccountCode:
      headerIndex.ledgeraccountcode !== undefined
        ? row[headerIndex.ledgeraccountcode]
        : "",

    ledgerAccountType:
      headerIndex.ledgeraccounttype !== undefined
        ? row[headerIndex.ledgeraccounttype]
        : "",
  }));
}
// Validate individual financial transactions.
// Validate individual financial transactions.
function validateTransaction(row, sourceType, batch) {
  const errors = [];

  const transactionDate = parseTransactionDate(row.date);
  const debit = parseAmount(row.debit);
  const credit = parseAmount(row.credit);

  if (!transactionDate) {
    errors.push("Invalid date. Use YYYY-MM-DD.");
  }

  const description = String(row.description ?? "").trim();

  if (!description || description.length > 1000) {
    errors.push("Description is required and must not exceed 1000 characters.");
  }

  if (debit === null) {
    errors.push("Invalid debit amount.");
  }

  if (credit === null) {
    errors.push("Invalid credit amount.");
  }

  if (debit !== null && credit !== null) {
    const debitValue = Number(debit);
    const creditValue = Number(credit);

    if (debitValue === 0 && creditValue === 0) {
      errors.push("Either debit or credit must be greater than zero.");
    }

    if (debitValue > 0 && creditValue > 0) {
      errors.push("A transaction cannot have both debit and credit amounts.");
    }
  }

  // Validate optional ledger account information.
  const ledgerAccountName = String(row.ledgerAccountName ?? "").trim() || null;

  const ledgerAccountCode = String(row.ledgerAccountCode ?? "").trim() || null;

  const suppliedAccountType = String(row.ledgerAccountType ?? "")
    .trim()
    .toUpperCase();

  if (ledgerAccountName && ledgerAccountName.length > 200) {
    errors.push("Ledger account name cannot exceed 200 characters.");
  }

  if (ledgerAccountCode && ledgerAccountCode.length > 100) {
    errors.push("Ledger account code cannot exceed 100 characters.");
  }

  if (
    suppliedAccountType &&
    !ALLOWED_LEDGER_ACCOUNT_TYPES.has(suppliedAccountType)
  ) {
    errors.push("Invalid ledger account type.");
  }

  // Bank statement records always represent bank accounts.
  const ledgerAccountType =
    sourceType === "BANK_STATEMENT" ? "BANK" : suppliedAccountType || null;

  if (errors.length) {
    return { valid: false, errors };
  }

  const isDebit = Number(debit) > 0;

  return {
    valid: true,

    record: {
      firmId: batch.firmId,
      clientId: batch.clientId,
      importBatchId: batch.id,

      recordType:
        sourceType === "BANK_STATEMENT" ? "BANK_TRANSACTION" : "LEDGER_ENTRY",

      direction: isDebit ? "DEBIT" : "CREDIT",

      externalReference: String(row.reference ?? "").trim() || null,

      transactionDate,
      description,
      amount: isDebit ? debit : credit,
      currency: "INR",

      // Ledger account classification.
      ledgerAccountName,
      ledgerAccountCode,
      ledgerAccountType,

      importRowNumber: row.rowNumber,

      rawData: {
        date: row.date,
        description: row.description,
        reference: row.reference,
        debit: row.debit,
        credit: row.credit,
        ledgerAccountName,
        ledgerAccountCode,
        ledgerAccountType,
      },
    },
  };
}
// Process an uploaded financial import batch.
export async function processFinancialImport(batchId, auth) {
  if (!batchId) {
    throw appError("Import batch ID is required.", 400);
  }

  const batch = await prisma.financialImportBatch.findFirst({
    where: {
      id: batchId,
      firmId: auth.firmId,
    },
  });

  if (!batch) {
    throw appError("Financial import batch not found.", 404);
  }
  // Verify that the user can access this client's financial data.
  const client = await prisma.client.findFirst({
    where: {
      id: batch.clientId,
      firmId: auth.firmId,
    },
    select: {
      id: true,
      assignedToUserId: true,
    },
  });

  if (!client) {
    throw appError("Client not found.", 404);
  }

  if (
    !["OWNER", "ADMIN"].includes(auth.role) &&
    client.assignedToUserId !== auth.userId
  ) {
    throw appError(
      "You are not authorized to process imports for this client.",
      403,
    );
  }

  if (batch.status !== "UPLOADED") {
    throw appError(
      `This batch cannot be processed because its current status is ${batch.status}.`,
      409,
    );
  }

  // Claim the batch so it cannot be processed twice concurrently.
  const claimed = await prisma.financialImportBatch.updateMany({
    where: {
      id: batch.id,
      firmId: auth.firmId,
      status: "UPLOADED",
    },
    data: {
      status: "VALIDATING",
    },
  });

  if (claimed.count !== 1) {
    throw appError(
      "This import batch is already being processed or has been processed.",
      409,
    );
  }

  try {
    // Prevent a manipulated storage key from escaping private storage.
    const filePath = path.resolve(STORAGE_ROOT, batch.storageKey);

    if (!filePath.startsWith(STORAGE_ROOT + path.sep)) {
      throw appError("Invalid financial import storage path.", 400);
    }
    const fileBuffer = await readFile(filePath);

    // Verify that the file size has not changed.
    if (BigInt(fileBuffer.length) !== batch.fileSize) {
      throw appError("Financial import file integrity check failed.", 400);
    }

    // Verify the original SHA-256 checksum.
    const currentChecksum = createHash("sha256")
      .update(fileBuffer)
      .digest("hex");

    if (currentChecksum !== batch.checksum) {
      throw appError(
        "Financial import file has been modified or corrupted.",
        400,
      );
    }

    const rows = parseFinancialCsv(fileBuffer);

    if (rows.length === 0) {
      throw appError("The CSV contains no financial transaction rows.", 400);
    }

    const validRecords = [];
    const rejectedRows = [];

    for (const row of rows) {
      const result = validateTransaction(row, batch.sourceType, batch);

      if (result.valid) {
        validRecords.push(result.record);
      } else {
        rejectedRows.push({
          rowNumber: row.rowNumber,
          errors: result.errors,
        });
      }
    }

    const importedCount = validRecords.length;
    const rejectedCount = rejectedRows.length;

    const finalStatus =
      importedCount === 0
        ? "FAILED"
        : rejectedCount > 0
          ? "PARTIALLY_IMPORTED"
          : "IMPORTED";

    const errorSummary = rejectedCount
      ? {
          totalRejectedRows: rejectedCount,
          errors: rejectedRows.slice(0, 100),
        }
      : undefined;

    await prisma.$transaction(async (tx) => {
      // Insert only validated financial records.
      for (let index = 0; index < validRecords.length; index += 500) {
        const chunk = validRecords.slice(index, index + 500);

        await tx.financialRecord.createMany({
          data: chunk,
        });
      }

      await tx.financialImportBatch.update({
        where: {
          id: batch.id,
        },
        data: {
          status: finalStatus,
          totalRows: rows.length,
          importedRows: importedCount,
          rejectedRows: rejectedCount,
          errorSummary: errorSummary ?? undefined,
          completedAt: new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          firmId: auth.firmId,
          actorUserId: auth.userId,
          action: "FINANCIAL_IMPORT_PROCESSED",
          entityType: "FinancialImportBatch",
          entityId: batch.id,
          metadata: {
            sourceType: batch.sourceType,
            totalRows: rows.length,
            importedRows: importedCount,
            rejectedRows: rejectedCount,
            status: finalStatus,
          },
        },
      });
    });

    return {
      batchId: batch.id,
      status: finalStatus,
      totalRows: rows.length,
      importedRows: importedCount,
      rejectedRows: rejectedCount,
      errors: rejectedRows.slice(0, 100),
    };
  } catch (error) {
    // Mark the batch as failed if processing could not complete.
    await prisma.financialImportBatch.updateMany({
      where: {
        id: batch.id,
        firmId: auth.firmId,
        status: "VALIDATING",
      },
      data: {
        status: "FAILED",
        completedAt: new Date(),
        errorSummary: {
          message: error.message || "Financial processing failed.",
        },
      },
    });

    throw error;
  }
}
