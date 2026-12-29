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

  // Retrieve audit events associated with this client.
  const auditLogs = await prisma.auditLog.findMany({
    where: {
      firmId: auth.firmId,
      entityType: "Client",
      entityId: clientId,
    },
    orderBy: { createdAt: "desc" },
    include: {
      actor: {
        select: {
          id: true,
          fullName: true,
        },
      },
    },
    take: 200,
  });

  // Convert work history into a common timeline format.
  const workActivities = client.workHistory.map((entry) => ({
    id: `work-${entry.id}`,
    source: "WORK_HISTORY",
    action: entry.action,
    description: entry.description,
    actor: entry.performedBy,
    createdAt: entry.createdAt,
    metadata: null,
  }));

  // Convert audit events into the same format.
  const auditActivities = auditLogs.map((entry) => ({
    id: `audit-${entry.id}`,
    source: "AUDIT_LOG",
    action: entry.action,
    description: entry.action.replaceAll("_", " "),
    actor: entry.actor,
    createdAt: entry.createdAt,
    metadata: entry.metadata,
  }));

  // Avoid duplicate events where the same action was written
  // to both ClientWorkHistory and AuditLog.
  const workEventKeys = new Set(
    client.workHistory.map(
      (entry) => `${entry.action}:${new Date(entry.createdAt).getTime()}`,
    ),
  );

  const uniqueAuditActivities = auditActivities.filter((entry) => {
    const key = `${entry.action}:${new Date(entry.createdAt).getTime()}`;
    return !workEventKeys.has(key);
  });

  const activityTimeline = [...workActivities, ...uniqueAuditActivities].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return {
    ...client,
    activityTimeline,
  };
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
  if (!["OWNER", "ADMIN"].includes(auth.role)) {
    throw appError(
      "Only firm owners and administrators can assign clients.",
      403,
    );
  }

  if (!employeeId) {
    throw appError("An employee must be selected.", 400);
  }

  return prisma.$transaction(async (tx) => {
    // Confirm that the selected user belongs to this exact firm
    // and that their account is active.
    const membership = await tx.firmMembership.findUnique({
      where: {
        firmId_userId: {
          firmId: auth.firmId,
          userId: employeeId,
        },
      },
      select: {
        firmId: true,
        userId: true,
        role: true,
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

    if (!membership || !membership.user.isActive) {
      throw appError(
        "Employee does not have an active account in your firm.",
        404,
      );
    }

    // Confirm that the client belongs to the administrator's firm.
    const client = await tx.client.findFirst({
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

    const now = new Date();

    // Close the previous active assignment.
    await tx.clientAssignment.updateMany({
      where: {
        firmId: auth.firmId,
        clientId,
        endedAt: null,
      },
      data: {
        endedAt: now,
      },
    });

    // Update the client's current employee.
    await tx.client.update({
      where: {
        id: clientId,
      },
      data: {
        assignedToUserId: employeeId,
      },
    });

    // Create the new assignment record.
    const assignment = await tx.clientAssignment.create({
      data: {
        firmId: auth.firmId,
        clientId,
        assignedToUserId: employeeId,
        assignedByUserId: auth.userId,
        notes: notes?.trim() || null,
      },
      include: {
        assignedTo: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        assignedBy: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    });

    // Add the assignment to the client's work history.
    await tx.clientWorkHistory.create({
      data: {
        firmId: auth.firmId,
        clientId,
        performedByUserId: auth.userId,
        action: "CLIENT_ASSIGNED",
        description: `Client assigned to ${membership.user.fullName}.`,
      },
    });

    // Record the assignment in the audit log.
    await tx.auditLog.create({
      data: {
        firmId: auth.firmId,
        actorUserId: auth.userId,
        action: "CLIENT_ASSIGNED",
        entityType: "Client",
        entityId: clientId,
        metadata: {
          employeeId,
          employeeName: membership.user.fullName,
          previousEmployeeId: client.assignedToUserId,
          newEmployeeId: employeeId,
          notes: notes?.trim() || null,
        },
        ipAddress: ipAddress(req),
      },
    });

    return {
      assignment,
      employee: membership.user,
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
        ipAddress: ipAddress(req),
      },
    });

    return history;
  });
}

export async function updateClientStatus(clientId, data, auth, req) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.client.findFirst({
      where: {
        id: clientId,
        firmId: auth.firmId,
      },
      select: {
        id: true,
        name: true,
        status: true,
      },
    });

    if (!existing) {
      throw appError("Client not found.", 404);
    }

    if (existing.status === data.status) {
      throw appError(`Client is already ${data.status.toLowerCase()}.`, 409);
    }

    const action =
      data.status === "INACTIVE" ? "CLIENT_DEACTIVATED" : "CLIENT_REACTIVATED";

    const description =
      data.reason?.trim() ||
      (data.status === "INACTIVE"
        ? "Client deactivated by firm administrator."
        : "Client reactivated by firm administrator.");

    const client = await tx.client.update({
      where: { id: clientId },
      data: { status: data.status },
    });

    await tx.clientWorkHistory.create({
      data: {
        firmId: auth.firmId,
        clientId,
        performedByUserId: auth.userId,
        action,
        description,
      },
    });

    await tx.auditLog.create({
      data: {
        firmId: auth.firmId,
        actorUserId: auth.userId,
        action,
        entityType: "Client",
        entityId: clientId,
        metadata: {
          previousStatus: existing.status,
          newStatus: data.status,
          reason: data.reason || null,
        },
        ipAddress: ipAddress(req),
      },
    });

    return client;
  });
}
