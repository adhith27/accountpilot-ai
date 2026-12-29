import { prisma } from "../config/database.js";

function appError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function parsePositiveInteger(value, fallback, maximum) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 1) {
    return fallback;
  }

  return Math.min(parsed, maximum);
}

// Build the access restrictions for the authenticated user.
async function buildAccessFilter(auth) {
  if (["OWNER", "ADMIN"].includes(auth.role)) {
    return {
      firmId: auth.firmId,
    };
  }

  const assignedClients = await prisma.client.findMany({
    where: {
      firmId: auth.firmId,
      assignedToUserId: auth.userId,
    },
    select: {
      id: true,
    },
  });

  return {
    firmId: auth.firmId,
    clientId: {
      in: assignedClients.map((client) => client.id),
    },
  };
}

// Convert BigInt into a JSON-compatible number.
function serializeBatch(batch) {
  return {
    ...batch,
    fileSize: Number(batch.fileSize),
  };
}

// List financial import batches with pagination and filters.
export async function listFinancialImports(auth, query) {
  const page = parsePositiveInteger(query.page, 1, 1000000);
  const limit = parsePositiveInteger(query.limit, 10, 100);
  const skip = (page - 1) * limit;

  const where = await buildAccessFilter(auth);

  if (query.status) {
    const allowedStatuses = [
      "UPLOADED",
      "VALIDATING",
      "READY",
      "IMPORTED",
      "PARTIALLY_IMPORTED",
      "FAILED",
      "CANCELLED",
      "VOIDED",
    ];

    if (!allowedStatuses.includes(query.status)) {
      throw appError("Invalid import status filter.", 400);
    }

    where.status = query.status;
  }

  if (query.sourceType) {
    const allowedSources = ["BANK_STATEMENT", "LEDGER"];

    if (!allowedSources.includes(query.sourceType)) {
      throw appError("Invalid import source filter.", 400);
    }

    where.sourceType = query.sourceType;
  }

  if (query.clientId) {
    const client = await prisma.client.findFirst({
      where: {
        id: query.clientId,
        firmId: auth.firmId,
        ...(["OWNER", "ADMIN"].includes(auth.role)
          ? {}
          : { assignedToUserId: auth.userId }),
      },
      select: {
        id: true,
      },
    });

    if (!client) {
      throw appError("Client not found or access denied.", 404);
    }

    where.clientId = client.id;
  }

  const [total, batches] = await prisma.$transaction([
    prisma.financialImportBatch.count({ where }),

    prisma.financialImportBatch.findMany({
      where,
      orderBy: {
        createdAt: "desc",
      },
      skip,
      take: limit,
      select: {
        id: true,
        fileName: true,
        sourceType: true,
        status: true,
        fileSize: true,
        totalRows: true,
        importedRows: true,
        rejectedRows: true,
        createdAt: true,
        completedAt: true,

        client: {
          select: {
            id: true,
            name: true,
          },
        },

        uploadedBy: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    }),
  ]);

  return {
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
    imports: batches.map(serializeBatch),
  };
}

// Get details of one financial import batch.
export async function getFinancialImportDetails(batchId, auth) {
  const where = await buildAccessFilter(auth);

  const batch = await prisma.financialImportBatch.findFirst({
    where: {
      id: batchId,
      ...where,
    },
    select: {
      id: true,
      fileName: true,
      sourceType: true,
      status: true,
      fileSize: true,
      totalRows: true,
      importedRows: true,
      rejectedRows: true,
      errorSummary: true,
      createdAt: true,
      completedAt: true,

      client: {
        select: {
          id: true,
          name: true,
        },
      },

      uploadedBy: {
        select: {
          id: true,
          fullName: true,
          email: true,
        },
      },

      financialRecords: {
        orderBy: {
          importRowNumber: "asc",
        },
        select: {
          id: true,
          recordType: true,
          direction: true,
          externalReference: true,
          transactionDate: true,
          description: true,
          amount: true,
          currency: true,
          importRowNumber: true,

          // Financial record voiding history.
          isVoided: true,
          voidedAt: true,
          voidedByUserId: true,
          voidReason: true,
        },
      },
    },
  });

  if (!batch) {
    throw appError("Financial import batch not found.", 404);
  }

  return {
    ...serializeBatch(batch),
    financialRecords: batch.financialRecords.map((record) => ({
      ...record,
      amount: record.amount.toString(),
    })),
  };
}
