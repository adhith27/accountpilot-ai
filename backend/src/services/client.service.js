import { prisma } from "../config/database.js";

function appError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function ipAddress(req) {
  return req.ip || null;
}

function normalizeOptional(value) {
  return value === "" || value === undefined ? null : value;
}

export async function createClient(data, auth, req) {
  try {
    return await prisma.$transaction(async (tx) => {
      const client = await tx.client.create({
        data: {
          firmId: auth.firmId,
          clientCode: data.clientCode,
          name: data.name,
          email: normalizeOptional(data.email),
          phone: normalizeOptional(data.phone),
          gstin: normalizeOptional(data.gstin),
          address: normalizeOptional(data.address),
        },
      });

      await tx.clientWorkHistory.create({
        data: {
          firmId: auth.firmId,
          clientId: client.id,
          performedByUserId: auth.userId,
          action: "CLIENT_CREATED",
          description: "Client registered in AccountPilot AI.",
        },
      });

      await tx.auditLog.create({
        data: {
          firmId: auth.firmId,
          actorUserId: auth.userId,
          action: "CLIENT_CREATED",
          entityType: "Client",
          entityId: client.id,
          ipAddress: ipAddress(req),
        },
      });

      return client;
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw appError("This client code already exists in your firm.", 409);
    }
    throw error;
  }
}

export async function listClients(auth) {
  const where = {
    firmId: auth.firmId,
  };

  if (auth.role === "ACCOUNTANT") {
    where.assignedToUserId = auth.userId;
  }

  return prisma.client.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      clientCode: true,
      name: true,
      email: true,
      phone: true,
      gstin: true,
      address: true,
      status: true,
      createdAt: true,
      assignedTo: {
        select: {
          id: true,
          fullName: true,
          email: true,
        },
      },
    },
  });
}

export async function getClient(clientId, auth) {
  const where = {
    id: clientId,
    firmId: auth.firmId,
  };

  if (auth.role === "ACCOUNTANT") {
    where.assignedToUserId = auth.userId;
  }

  const client = await prisma.client.findFirst({
    where,
    include: {
      assignedTo: {
        select: {
          id: true,
          fullName: true,
          email: true,
        },
      },
      assignments: {
        orderBy: { assignedAt: "desc" },
        include: {
          assignedTo: {
            select: { id: true, fullName: true, email: true },
          },
          assignedBy: {
            select: { id: true, fullName: true },
          },
        },
      },
      workHistory: {
        orderBy: { createdAt: "desc" },
        include: {
          performedBy: {
            select: { id: true, fullName: true },
          },
        },
      },
    },
  });

  if (!client) {
    throw appError("Client not found.", 404);
  }

  return client;
}

export async function updateClient(clientId, data, auth, req) {
  const existing = await prisma.client.findFirst({
    where: {
      id: clientId,
      firmId: auth.firmId,
    },
    select: { id: true },
  });

  if (!existing) {
    throw appError("Client not found.", 404);
  }

  const updateData = {};

  for (const field of ["name", "email", "phone", "gstin", "address"]) {
    if (data[field] !== undefined) {
      updateData[field] = normalizeOptional(data[field]);
    }
  }

  return prisma.$transaction(async (tx) => {
    const client = await tx.client.update({
      where: { id: clientId },
      data: updateData,
    });

    await tx.clientWorkHistory.create({
      data: {
        firmId: auth.firmId,
        clientId,
        performedByUserId: auth.userId,
        action: "CLIENT_UPDATED",
        description: "Client profile updated.",
      },
    });

    await tx.auditLog.create({
      data: {
        firmId: auth.firmId,
        actorUserId: auth.userId,
        action: "CLIENT_UPDATED",
        entityType: "Client",
        entityId: clientId,
        metadata: { updatedFields: Object.keys(updateData) },
        ipAddress: ipAddress(req),
      },
    });

    return client;
  });
}

export async function assignClient(clientId, employeeId, notes, auth, req) {
  const employee = await prisma.firmMembership.findUnique({
    where: {
      firmId_userId: {
        firmId: auth.firmId,
        userId: employeeId,
      },
    },
    select: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          isActive: true,
        },
      },
    },
  });

  if (!employee || !employee.user.isActive) {
    throw appError("Employee does not exist or is inactive in your firm.", 404);
  }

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

  if (client.assignedToUserId === employeeId) {
    throw appError("This employee is already assigned to the client.", 409);
  }

  return prisma.$transaction(async (tx) => {
    const now = new Date();

    await tx.clientAssignment.updateMany({
      where: {
        firmId: auth.firmId,
        clientId,
        endedAt: null,
      },
      data: { endedAt: now },
    });

    await tx.client.update({
      where: { id: clientId },
      data: { assignedToUserId: employeeId },
    });

    const assignment = await tx.clientAssignment.create({
      data: {
        firmId: auth.firmId,
        clientId,
        assignedToUserId: employeeId,
        assignedByUserId: auth.userId,
        notes: notes || null,
      },
    });

    await tx.clientWorkHistory.create({
      data: {
        firmId: auth.firmId,
        clientId,
        performedByUserId: auth.userId,
        action: "CLIENT_ASSIGNED",
        description: `Client assigned to ${employee.user.fullName}.`,
      },
    });

    await tx.auditLog.create({
      data: {
        firmId: auth.firmId,
        actorUserId: auth.userId,
        action: "CLIENT_ASSIGNED",
        entityType: "Client",
        entityId: clientId,
        metadata: {
          employeeId,
          employeeName: employee.user.fullName,
        },
        ipAddress: ipAddress(req),
      },
    });

    return {
      assignment,
      employee: employee.user,
    };
  });
}

export async function recordClientWork(clientId, data, auth, req) {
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
      "You can record work only for clients assigned to you.",
      403,
    );
  }

  return prisma.$transaction(async (tx) => {
    const history = await tx.clientWorkHistory.create({
      data: {
        firmId: auth.firmId,
        clientId,
        performedByUserId: auth.userId,
        action: data.action,
        description: data.description,
      },
      include: {
        performedBy: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    });

    await tx.auditLog.create({
      data: {
        firmId: auth.firmId,
        actorUserId: auth.userId,
        action: "CLIENT_WORK_RECORDED",
        entityType: "ClientWorkHistory",
        entityId: history.id,
        metadata: {
          clientId,
          clientName: client.name,
          workType: data.action,
        },
        ipAddress: req.ip || null,
      },
    });

    return history;
  });
}
