import { unlink } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { prisma } from "../config/database.js";

const STORAGE_ROOT = fileURLToPath(
  new URL("../../storage/financial-imports/", import.meta.url),
);

function appError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// Confirm the batch belongs to the user's firm and the user
// is allowed to access its client.
async function getAccessibleBatch(batchId, auth) {
  const batch = await prisma.financialImportBatch.findFirst({
    where: {
      id: batchId,
      firmId: auth.firmId,
    },
    select: {
      id: true,
      firmId: true,
      clientId: true,
      fileName: true,
      storageKey: true,
      sourceType: true,
      status: true,
      importedRows: true,
    },
  });

  if (!batch) {
    throw appError("Financial import batch not found.", 404);
  }

  if (!["OWNER", "ADMIN"].includes(auth.role)) {
    const client = await prisma.client.findFirst({
      where: {
        id: batch.clientId,
        firmId: auth.firmId,
      },
      select: {
        assignedToUserId: true,
      },
    });

    if (!client || client.assignedToUserId !== auth.userId) {
      throw appError("You do not have access to this financial import.", 403);
    }
  }

  return batch;
}

// Resolve only a storage key matching this batch's firm and client.
// This prevents path traversal and access to unrelated files.
function resolveBatchFilePath(batch) {
  const segments = batch.storageKey.split("/");

  if (
    segments.length !== 3 ||
    segments[0] !== batch.firmId ||
    segments[1] !== batch.clientId ||
    !/^[0-9a-f-]{36}\.csv$/i.test(segments[2])
  ) {
    throw appError("The stored financial import path is invalid.", 500);
  }

  const filePath = path.resolve(STORAGE_ROOT, ...segments);
  const relativePath = path.relative(STORAGE_ROOT, filePath);

  if (
    !relativePath ||
    relativePath.startsWith("..") ||
    path.isAbsolute(relativePath)
  ) {
    throw appError("The stored financial import path is invalid.", 500);
  }

  return filePath;
}

// Cancel an uploaded batch that has not started processing.
export async function cancelFinancialImport(batchId, auth, ipAddress) {
  const batch = await getAccessibleBatch(batchId, auth);

  if (batch.status !== "UPLOADED") {
    throw appError(
      `This batch cannot be cancelled because its current status is ${batch.status}.`,
      409,
    );
  }

  const filePath = resolveBatchFilePath(batch);

  const cancelledBatch = await prisma.$transaction(async (tx) => {
    // Conditional transition prevents cancellation from racing
    // with the processing service's UPLOADED -> VALIDATING claim.
    const transition = await tx.financialImportBatch.updateMany({
      where: {
        id: batch.id,
        firmId: auth.firmId,
        status: "UPLOADED",
      },
      data: {
        status: "CANCELLED",
        completedAt: new Date(),
      },
    });

    if (transition.count !== 1) {
      throw appError(
        "This batch has already started processing or changed status.",
        409,
      );
    }

    const updatedBatch = await tx.financialImportBatch.findUnique({
      where: { id: batch.id },
    });

    await tx.auditLog.create({
      data: {
        firmId: auth.firmId,
        actorUserId: auth.userId,
        action: "FINANCIAL_IMPORT_CANCELLED",
        entityType: "FinancialImportBatch",
        entityId: batch.id,
        metadata: {
          clientId: batch.clientId,
          fileName: batch.fileName,
          sourceType: batch.sourceType,
          previousStatus: "UPLOADED",
          newStatus: "CANCELLED",
        },
        ipAddress: ipAddress || null,
      },
    });

    return updatedBatch;
  });

  // The database transition happens first. Processing can no longer
  // claim this batch after it has become CANCELLED.
  try {
    await unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      // Keep the cancellation and audit history even if file cleanup
      // needs operational attention.
      console.error(
        `Cancelled import ${batch.id}, but its CSV file could not be removed:`,
        error,
      );
    }
  }

  return {
    batchId: cancelledBatch.id,
    status: cancelledBatch.status,
    fileName: batch.fileName,
    message: "Financial import cancelled. Batch history has been preserved.",
  };
}

// Void imported records without deleting their financial history.
export async function voidFinancialImport(batchId, reason, auth, ipAddress) {
  const cleanReason = String(reason ?? "").trim();

  if (!cleanReason) {
    throw appError("A reason is required to void a financial import.", 400);
  }

  if (cleanReason.length > 1000) {
    throw appError("The void reason cannot exceed 1000 characters.", 400);
  }

  const batch = await getAccessibleBatch(batchId, auth);

  if (!["IMPORTED", "PARTIALLY_IMPORTED"].includes(batch.status)) {
    throw appError(
      `This batch cannot be voided because its current status is ${batch.status}.`,
      409,
    );
  }

  const now = new Date();

  return prisma.$transaction(
    async (tx) => {
      const records = await tx.financialRecord.findMany({
        where: {
          firmId: auth.firmId,
          clientId: batch.clientId,
          importBatchId: batch.id,
          isVoided: false,
        },
        select: {
          id: true,
        },
      });

      if (records.length === 0) {
        throw appError(
          "No active financial records were found for this import batch.",
          409,
        );
      }

      const recordIds = records.map((record) => record.id);

      // A record referenced by any reconciliation match must not
      // be voided through this operation.
      const existingMatch = await tx.reconciliationMatch.findFirst({
        where: {
          OR: [
            { bankRecordId: { in: recordIds } },
            { ledgerRecordId: { in: recordIds } },
          ],
        },
        select: {
          id: true,
        },
      });

      if (existingMatch) {
        throw appError(
          "This import cannot be voided because one or more records are linked to a reconciliation match.",
          409,
        );
      }

      // Preserve exception history too, including resolved exceptions.
      const existingException = await tx.reconciliationException.findFirst({
        where: {
          OR: [
            { bankRecordId: { in: recordIds } },
            { ledgerRecordId: { in: recordIds } },
          ],
        },
        select: {
          id: true,
        },
      });

      if (existingException) {
        throw appError(
          "This import cannot be voided because one or more records are linked to a reconciliation exception.",
          409,
        );
      }

      // Conditional transition protects against duplicate void requests.
      const transition = await tx.financialImportBatch.updateMany({
        where: {
          id: batch.id,
          firmId: auth.firmId,
          status: {
            in: ["IMPORTED", "PARTIALLY_IMPORTED"],
          },
        },
        data: {
          status: "VOIDED",
        },
      });

      if (transition.count !== 1) {
        throw appError("This batch has already been changed or voided.", 409);
      }

      const recordUpdate = await tx.financialRecord.updateMany({
        where: {
          firmId: auth.firmId,
          clientId: batch.clientId,
          importBatchId: batch.id,
          isVoided: false,
        },
        data: {
          isVoided: true,
          voidedAt: now,
          voidedByUserId: auth.userId,
          voidReason: cleanReason,
        },
      });

      if (recordUpdate.count !== records.length) {
        throw appError(
          "The financial records changed during voiding. Please retry.",
          409,
        );
      }

      await tx.auditLog.create({
        data: {
          firmId: auth.firmId,
          actorUserId: auth.userId,
          action: "FINANCIAL_IMPORT_VOIDED",
          entityType: "FinancialImportBatch",
          entityId: batch.id,
          metadata: {
            clientId: batch.clientId,
            fileName: batch.fileName,
            previousStatus: batch.status,
            newStatus: "VOIDED",
            voidedRecordCount: recordUpdate.count,
            reason: cleanReason,
          },
          ipAddress: ipAddress || null,
        },
      });

      return {
        batchId: batch.id,
        status: "VOIDED",
        voidedRecordCount: recordUpdate.count,
        reason: cleanReason,
        message:
          "Financial import voided. Financial records and audit history have been preserved.",
      };
    },
    {
      isolationLevel: "Serializable",
    },
  );
}
