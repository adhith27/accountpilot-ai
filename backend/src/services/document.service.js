import { randomUUID, createHash } from "node:crypto";
import { mkdir, writeFile, unlink, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { fileTypeFromBuffer } from "file-type";
import { prisma } from "../config/database.js";

const STORAGE_ROOT = fileURLToPath(
  new URL("../../storage/documents/", import.meta.url),
);

const ALLOWED_FILE_TYPES = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};

const ALLOWED_DOCUMENT_TYPES = new Set([
  "BANK_STATEMENT",
  "INVOICE",
  "LEDGER",
  "GST_RETURN",
  "OTHER",
]);

function appError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function getDocumentStoragePath(storageKey) {
  const absolutePath = path.resolve(STORAGE_ROOT, storageKey);
  const relativePath = path.relative(STORAGE_ROOT, absolutePath);

  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    throw appError("Invalid document storage location.", 500);
  }

  return absolutePath;
}

function safeDisplayName(originalName) {
  const baseName = path.basename(originalName || "document");
  const cleaned = baseName
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[<>:"/\\|?*]/g, "_")
    .trim();

  return (cleaned || "document").slice(0, 180);
}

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
      "You can only upload documents for clients assigned to you.",
      403,
    );
  }

  return client;
}

export async function uploadDocument(file, clientId, documentType, auth, req) {
  if (!file) {
    throw appError("Please select a document to upload.", 400);
  }

  if (!clientId) {
    throw appError("A client ID is required.", 400);
  }

  if (file.size <= 0) {
    throw appError("The uploaded file is empty.", 400);
  }

  if (file.size > 10 * 1024 * 1024) {
    throw appError("File size cannot exceed 10 MB.", 413);
  }

  if (documentType !== undefined && !ALLOWED_DOCUMENT_TYPES.has(documentType)) {
    throw appError("Invalid document type.", 400);
  }

  const client = await verifyClientAccess(clientId, auth);

  // Verify the actual file signature, not just the supplied MIME type.
  const detectedType = await fileTypeFromBuffer(file.buffer);

  if (!detectedType || !ALLOWED_FILE_TYPES[detectedType.mime]) {
    throw appError(
      "Unsupported or invalid file content. Upload a valid PDF, JPG or PNG.",
      400,
    );
  }

  if (detectedType.mime !== file.mimetype) {
    throw appError(
      "The file content does not match its declared file type.",
      400,
    );
  }

  const checksum = createHash("sha256").update(file.buffer).digest("hex");

  // Detect an existing identical file for this firm and client.
  const duplicate = await prisma.document.findFirst({
    where: {
      firmId: auth.firmId,
      clientId,
      checksum,
    },
    select: {
      id: true,
      fileName: true,
    },
  });

  if (duplicate) {
    throw appError(
      "This document has already been uploaded for this client.",
      409,
    );
  }

  const extension = ALLOWED_FILE_TYPES[detectedType.mime];
  const storageFileName = `${randomUUID()}.${extension}`;

  const relativeStorageKey = [auth.firmId, clientId, storageFileName].join("/");

  const absoluteStoragePath = path.join(
    STORAGE_ROOT,
    auth.firmId,
    clientId,
    storageFileName,
  );

  let fileSaved = false;

  try {
    await mkdir(path.dirname(absoluteStoragePath), {
      recursive: true,
    });

    await writeFile(absoluteStoragePath, file.buffer, {
      flag: "wx",
    });

    fileSaved = true;

    const document = await prisma.$transaction(async (tx) => {
      const createdDocument = await tx.document.create({
        data: {
          firmId: auth.firmId,
          clientId,
          uploadedByUserId: auth.userId,
          fileName: safeDisplayName(file.originalname),
          storageKey: relativeStorageKey,
          mimeType: detectedType.mime,
          fileSize: BigInt(file.size),
          checksum,
          documentType: documentType || "OTHER",
          status: "UPLOADED",
        },
      });

      await tx.auditLog.create({
        data: {
          firmId: auth.firmId,
          actorUserId: auth.userId,
          action: "DOCUMENT_UPLOADED",
          entityType: "Document",
          entityId: createdDocument.id,
          metadata: {
            clientId,
            clientName: client.name,
            fileName: createdDocument.fileName,
            mimeType: createdDocument.mimeType,
            fileSize: file.size,
            documentType: createdDocument.documentType,
            checksum,
          },
          ipAddress: req.ip || null,
        },
      });

      return createdDocument;
    });

    // Convert BigInt so Express can serialize the response as JSON.
    return {
      ...document,
      fileSize: Number(document.fileSize),
    };
  } catch (error) {
    // Do not leave an orphaned file if the database operation fails.
    if (fileSaved) {
      try {
        await unlink(absoluteStoragePath);
      } catch (cleanupError) {
        console.error("Document cleanup failed:", cleanupError);
      }
    }

    throw error;
  }
}

export async function listDocuments(auth, clientId = null) {
  const where = {
    firmId: auth.firmId,
    isDeleted: false,
  };
  if (clientId) {
    where.clientId = clientId;
  }

  // Accountants and other non-admin roles can only
  // access documents belonging to their assigned clients.
  if (!["OWNER", "ADMIN"].includes(auth.role)) {
    where.client = {
      assignedToUserId: auth.userId,
    };
  }

  const documents = await prisma.document.findMany({
    where,
    select: {
      id: true,
      clientId: true,
      fileName: true,
      mimeType: true,
      fileSize: true,
      documentType: true,
      status: true,
      extractedData: true,
      uploadedAt: true,
      updatedAt: true,

      client: {
        select: {
          name: true,
        },
      },
    },
    orderBy: {
      uploadedAt: "desc",
    },
    take: 100,
  });

  return documents.map((document) => ({
    ...document,
    fileSize: Number(document.fileSize),
  }));
}

export async function getDocumentForDownload(documentId, auth) {
  if (!documentId) {
    throw appError("Document ID is required.", 400);
  }

  const where = {
    id: documentId,
    firmId: auth.firmId,
    isDeleted: false,
  };

  if (!["OWNER", "ADMIN"].includes(auth.role)) {
    where.client = {
      assignedToUserId: auth.userId,
    };
  }

  const document = await prisma.document.findFirst({
    where,
    select: {
      id: true,
      fileName: true,
      mimeType: true,
      storageKey: true,
    },
  });

  if (!document) {
    throw appError("Document not found.", 404);
  }

  const absolutePath = path.resolve(STORAGE_ROOT, document.storageKey);

  // Prevent path traversal outside the private storage directory.
  const relativePath = path.relative(STORAGE_ROOT, absolutePath);

  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    throw appError("Invalid document storage location.", 500);
  }

  return {
    ...document,
    absolutePath,
  };
}

export async function processDocumentWithOcr(documentId, auth) {
  if (!documentId) {
    throw appError("Document ID is required.", 400);
  }

  // Find document within the authenticated user's firm.
  const where = {
    id: documentId,
    firmId: auth.firmId,
    isDeleted: false,
  };
  // Restrict non-admin users to their assigned clients.
  if (!["OWNER", "ADMIN"].includes(auth.role)) {
    where.client = {
      assignedToUserId: auth.userId,
    };
  }

  const document = await prisma.document.findFirst({
    where,
    select: {
      id: true,
      fileName: true,
      storageKey: true,
      mimeType: true,
      documentType: true,
      status: true,
    },
  });

  if (!document) {
    throw appError("Document not found.", 404);
  }

  if (["PROCESSING", "PROCESSED"].includes(document.status)) {
    throw appError(
      `Document is already ${document.status.toLowerCase()}.`,
      409,
    );
  }

  const absolutePath = path.resolve(STORAGE_ROOT, document.storageKey);
  const relativePath = path.relative(STORAGE_ROOT, absolutePath);

  // Prevent path traversal.
  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    throw appError("Invalid document storage location.", 500);
  }

  // Mark document as processing.
  await prisma.document.update({
    where: { id: document.id },
    data: { status: "PROCESSING" },
  });

  try {
    const fileBuffer = await readFile(absolutePath);

    const formData = new FormData();

    formData.append(
      "file",
      new Blob([fileBuffer], {
        type: document.mimeType,
      }),
      document.fileName,
    );

    const aiServiceUrl = (
      process.env.AI_SERVICE_URL || "http://127.0.0.1:8000"
    ).replace(/\/+$/, "");

    const response = await fetch(`${aiServiceUrl}/ocr/extract`, {
      method: "POST",
      body: formData,
      signal: AbortSignal.timeout(120000),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.detail || result.message || "AI processing failed.",
      );
    }

    if (!result.extraction || !result.classification) {
      throw new Error("OCR or document classification result is missing.");
    }

    // Keep the original accountant-selected category.
    // Store automatic prediction separately for review.
    const updatedDocument = await prisma.document.update({
      where: { id: document.id },
      data: {
        status: "PROCESSED",

        extractedData: {
          ...result.extraction,

          classification: result.classification,

          processedAt: new Date().toISOString(),
        },
      },
      select: {
        id: true,
        fileName: true,
        documentType: true,
        status: true,
        extractedData: true,
        updatedAt: true,
      },
    });

    return updatedDocument;
  } catch (error) {
    // Allow failed documents to be retried.
    await prisma.document
      .update({
        where: { id: document.id },
        data: { status: "FAILED" },
      })
      .catch((updateError) => {
        console.error("Unable to update document failure status:", updateError);
      });

    console.error("Document processing failed:", error);

    throw appError(
      "Document OCR and classification failed. Please try again.",
      502,
    );
  }
}

export async function reviewDocumentClassification(
  documentId,
  finalDocumentType,
  auth,
  req,
) {
  if (!["OWNER", "ADMIN", "REVIEWER"].includes(auth.role)) {
    throw appError(
      "You do not have permission to review document classifications.",
      403,
    );
  }

  if (!documentId) {
    throw appError("Document ID is required.", 400);
  }

  if (!ALLOWED_DOCUMENT_TYPES.has(finalDocumentType)) {
    throw appError("Invalid document category.", 400);
  }

  const document = await prisma.document.findFirst({
    where: {
      id: documentId,
      firmId: auth.firmId,
      isDeleted: false,
    },
    select: {
      id: true,
      firmId: true,
      clientId: true,
      documentType: true,
      status: true,
      extractedData: true,
    },
  });

  if (!document) {
    throw appError("Document not found.", 404);
  }

  if (document.status !== "PROCESSED") {
    throw appError(
      "Only successfully processed documents can be reviewed.",
      400,
    );
  }

  const extractedData =
    document.extractedData &&
    typeof document.extractedData === "object" &&
    !Array.isArray(document.extractedData)
      ? document.extractedData
      : {};

  if (!extractedData.classification) {
    throw appError(
      "Automatic classification is not available for this document.",
      400,
    );
  }

  const originalSelectedType = document.documentType;

  const prediction = extractedData.classification.predicted_type;

  const decision = finalDocumentType === prediction ? "ACCEPTED" : "CORRECTED";

  const updatedExtractedData = {
    ...extractedData,
    humanReview: {
      reviewed: true,
      originalSelectedType,
      predictedType: prediction,
      finalDocumentType,
      reviewedBy: auth.userId,
      reviewedAt: new Date().toISOString(),
      decision,
    },
  };

  const updatedDocument = await prisma.$transaction(async (tx) => {
    const updated = await tx.document.update({
      where: {
        id: document.id,
      },
      data: {
        documentType: finalDocumentType,
        extractedData: updatedExtractedData,
      },
      select: {
        id: true,
        fileName: true,
        documentType: true,
        status: true,
        extractedData: true,
        updatedAt: true,
      },
    });

    await tx.auditLog.create({
      data: {
        firmId: auth.firmId,
        actorUserId: auth.userId,
        action: `DOCUMENT_CLASSIFICATION_${decision}`,
        entityType: "Document",
        entityId: document.id,
        metadata: {
          clientId: document.clientId,
          originalSelectedType,
          predictedType: prediction,
          finalDocumentType,
          decision,
        },
        ipAddress: req.ip || null,
      },
    });

    return updated;
  });

  return updatedDocument;
}

export async function deleteDocument(documentId, reason, auth, req) {
  if (!documentId) {
    throw appError("Document ID is required.", 400);
  }

  if (!["OWNER", "ADMIN"].includes(auth.role)) {
    throw appError(
      "Only firm owners and administrators can delete documents.",
      403,
    );
  }

  const cleanReason = reason?.trim();

  if (!cleanReason || cleanReason.length < 5) {
    throw appError(
      "Please provide a deletion reason of at least 5 characters.",
      400,
    );
  }

  if (cleanReason.length > 500) {
    throw appError("Deletion reason cannot exceed 500 characters.", 400);
  }

  return prisma.$transaction(async (tx) => {
    const document = await tx.document.findFirst({
      where: {
        id: documentId,
        firmId: auth.firmId,
        isDeleted: false,
      },
      select: {
        id: true,
        clientId: true,
        fileName: true,
        storageKey: true,
        status: true,
        documentType: true,
      },
    });

    if (!document) {
      throw appError("Document not found.", 404);
    }

    if (document.status === "PROCESSING") {
      throw appError(
        "A document currently being processed cannot be deleted.",
        409,
      );
    }

    const linkedRecords = await tx.financialRecord.count({
      where: {
        sourceDocumentId: document.id,
      },
    });

    if (linkedRecords > 0) {
      throw appError(
        "This document is linked to financial records and cannot be deleted.",
        409,
      );
    }

    const updatedDocument = await tx.document.updateMany({
      where: {
        id: document.id,
        firmId: auth.firmId,
        isDeleted: false,
        status: { not: "PROCESSING" },
      },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedByUserId: auth.userId,
        deletionReason: cleanReason,
      },
    });

    if (updatedDocument.count !== 1) {
      throw appError(
        "The document could not be deleted. Please refresh and try again.",
        409,
      );
    }

    await tx.auditLog.create({
      data: {
        firmId: auth.firmId,
        actorUserId: auth.userId,
        action: "DOCUMENT_DELETED",
        entityType: "Document",
        entityId: document.id,
        metadata: {
          clientId: document.clientId,
          fileName: document.fileName,
          documentType: document.documentType,
          previousStatus: document.status,
          reason: cleanReason,
          deletionType: "SOFT_DELETE",
        },
        ipAddress: req.ip || null,
      },
    });

    return {
      id: document.id,
      fileName: document.fileName,
      isDeleted: true,
      deletedAt: new Date(),
      message: "Document deleted successfully.",
    };
  });
}
