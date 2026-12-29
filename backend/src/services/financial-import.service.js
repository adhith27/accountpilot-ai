import { randomUUID, createHash } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { parse } from "csv-parse/sync";
import { prisma } from "../config/database.js";

// Private storage directory for financial CSV imports.
const STORAGE_ROOT = fileURLToPath(
  new URL("../../storage/financial-imports/", import.meta.url),
);

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_SOURCE_TYPES = new Set(["BANK_STATEMENT", "LEDGER"]);

function appError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// Clean the original filename before storing it in the database.
function safeDisplayName(originalName) {
  const baseName = path.basename(originalName || "financial-import.csv");

  const cleaned = baseName
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[<>:"/\\|?*]/g, "_")
    .trim();

  return (cleaned || "financial-import.csv").slice(0, 180);
}

// Check that the client belongs to this firm and that
// non-admin users are assigned to that client.
async function verifyClientAccess(clientId, auth) {
  const client = await prisma.client.findFirst({
    where: {
      id: clientId,
      firmId: auth.firmId,
    },
    select: {
      id: true,
      name: true,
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
      "You can only import financial data for clients assigned to you.",
      403,
    );
  }

  return client;
}

// Validate CSV text and its basic structure.
// Detailed financial column and transaction validation
// will be performed in the next processing stage.
function validateCsvContent(buffer) {
  let csvText;

  try {
    csvText = new TextDecoder("utf-8", {
      fatal: true,
    }).decode(buffer);
  } catch {
    throw appError(
      "Invalid CSV encoding. Please upload a UTF-8 encoded CSV file.",
      400,
    );
  }

  if (csvText.includes("\u0000")) {
    throw appError("The CSV file contains invalid binary data.", 400);
  }

  let rows;

  try {
    rows = parse(csvText, {
      bom: true,
      skip_empty_lines: true,
      relax_column_count: true,
      trim: true,
      max_record_size: 1024 * 1024,
    });
  } catch {
    throw appError("The CSV file is malformed or cannot be parsed.", 400);
  }

  if (!Array.isArray(rows) || rows.length < 2) {
    throw appError(
      "The CSV must contain a header row and at least one data row.",
      400,
    );
  }

  const headers = rows[0].map((header) => String(header ?? "").trim());

  if (headers.length < 2 || headers.some((header) => !header)) {
    throw appError(
      "The CSV must contain at least two non-empty column headers.",
      400,
    );
  }

  const normalizedHeaders = headers.map((header) => header.toLowerCase());

  if (new Set(normalizedHeaders).size !== normalizedHeaders.length) {
    throw appError("The CSV contains duplicate column headers.", 400);
  }

  return {
    totalRows: rows.length - 1,
  };
}

// Upload a financial CSV and create its import batch.
export async function uploadFinancialImport(
  file,
  clientId,
  sourceType,
  auth,
  req,
) {
  if (!file) {
    throw appError("Please select a CSV file to upload.", 400);
  }

  if (!clientId) {
    throw appError("A client ID is required.", 400);
  }

  if (!sourceType || !ALLOWED_SOURCE_TYPES.has(sourceType)) {
    throw appError(
      "Invalid import source. Select BANK_STATEMENT or LEDGER.",
      400,
    );
  }

  if (!file.originalname.toLowerCase().endsWith(".csv")) {
    throw appError("Only CSV files are allowed.", 400);
  }

  if (!file.buffer || file.size <= 0) {
    throw appError("The uploaded CSV file is empty.", 400);
  }

  if (file.size > MAX_FILE_SIZE) {
    throw appError("CSV file size cannot exceed 10 MB.", 413);
  }

  // Verify client and firm access before processing the upload.
  const client = await verifyClientAccess(clientId, auth);

  // Validate UTF-8 encoding, CSV syntax and header structure.
  const csvInfo = validateCsvContent(file.buffer);

  // SHA-256 checksum identifies identical uploaded files.
  const checksum = createHash("sha256").update(file.buffer).digest("hex");

  // The schema enforces uniqueness of firmId + checksum.
  const duplicate = await prisma.financialImportBatch.findFirst({
    where: {
      firmId: auth.firmId,
      checksum,
    },
    select: {
      id: true,
      fileName: true,
    },
  });

  if (duplicate) {
    throw appError(
      "This financial file has already been uploaded to your firm.",
      409,
    );
  }

  const storageFileName = `${randomUUID()}.csv`;

  const relativeStorageKey = [auth.firmId, clientId, storageFileName].join("/");

  const absoluteStoragePath = path.join(
    STORAGE_ROOT,
    auth.firmId,
    clientId,
    storageFileName,
  );

  let fileSaved = false;

  try {
    // Create the private storage directory.
    await mkdir(path.dirname(absoluteStoragePath), {
      recursive: true,
    });

    // "wx" prevents overwriting an existing file.
    await writeFile(absoluteStoragePath, file.buffer, {
      flag: "wx",
    });

    fileSaved = true;

    // Create the import batch and audit log atomically.
    const importBatch = await prisma.$transaction(async (tx) => {
      const createdBatch = await tx.financialImportBatch.create({
        data: {
          firmId: auth.firmId,
          clientId,
          uploadedByUserId: auth.userId,

          fileName: safeDisplayName(file.originalname),
          storageKey: relativeStorageKey,
          checksum,
          fileSize: BigInt(file.size),

          sourceType,
          status: "UPLOADED",

          totalRows: csvInfo.totalRows,
          importedRows: 0,
          rejectedRows: 0,
        },
      });

      await tx.auditLog.create({
        data: {
          firmId: auth.firmId,
          actorUserId: auth.userId,
          action: "FINANCIAL_IMPORT_UPLOADED",
          entityType: "FinancialImportBatch",
          entityId: createdBatch.id,

          metadata: {
            clientId,
            clientName: client.name,
            fileName: createdBatch.fileName,
            sourceType,
            fileSize: file.size,
            checksum,
            totalRows: csvInfo.totalRows,
          },

          ipAddress: req.ip || null,
        },
      });

      return createdBatch;
    });

    // Convert BigInt to Number for JSON serialization.
    return {
      ...importBatch,
      fileSize: Number(importBatch.fileSize),
    };
  } catch (error) {
    // Clean up the file if database creation fails.
    if (fileSaved) {
      try {
        await unlink(absoluteStoragePath);
      } catch (cleanupError) {
        console.error("Financial import file cleanup failed:", cleanupError);
      }
    }

    // Handle duplicate upload races gracefully.
    if (error.code === "P2002") {
      throw appError(
        "This financial file has already been uploaded to your firm.",
        409,
      );
    }

    throw error;
  }
}
