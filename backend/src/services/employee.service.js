import bcrypt from "bcryptjs";
import { prisma } from "../config/database.js";

function appError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function getIpAddress(req) {
  return req.ip || null;
}

// ==========================================
// CREATE EMPLOYEE
// ==========================================

export async function createEmployee(data, auth, req) {
  const { fullName, email, password, role } = data;

  if (Buffer.byteLength(password, "utf8") > 72) {
    throw appError("Password must not exceed 72 UTF-8 bytes.", 400);
  }

  // Only the owner may create another admin.
  if (role === "ADMIN" && auth.role !== "OWNER") {
    throw appError("Only the firm owner can create an admin.", 403);
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingUser) {
    throw appError("This email already has an AccountPilot account.", 409);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName,
          email,
          passwordHash,
          isActive: true,
        },
        select: {
          id: true,
          fullName: true,
          email: true,
        },
      });

      const membership = await tx.firmMembership.create({
        data: {
          firmId: auth.firmId,
          userId: user.id,
          role,
        },
        select: {
          id: true,
          role: true,
          createdAt: true,
        },
      });

      await tx.auditLog.create({
        data: {
          firmId: auth.firmId,
          actorUserId: auth.userId,
          action: "EMPLOYEE_CREATED",
          entityType: "User",
          entityId: user.id,
          metadata: { role },
          ipAddress: getIpAddress(req),
        },
      });

      return { user, membership };
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw appError("An account with this email already exists.", 409);
    }

    throw error;
  }
}

// ==========================================
// LIST EMPLOYEES
// ==========================================

export async function listEmployees(firmId) {
  const memberships = await prisma.firmMembership.findMany({
    where: { firmId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      role: true,
      createdAt: true,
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

  return memberships;
}

// ==========================================
// CHANGE EMPLOYEE ROLE
// Uses FirmMembership ID
// ==========================================

export async function changeEmployeeRole(employeeId, newRole, auth, req) {
  const membership = await prisma.firmMembership.findFirst({
    where: {
      id: employeeId,
      firmId: auth.firmId,
    },
    select: {
      id: true,
      userId: true,
      role: true,
    },
  });

  if (!membership) {
    throw appError("Employee not found in this firm.", 404);
  }

  if (membership.userId === auth.userId) {
    throw appError("You cannot change your own role.", 400);
  }

  if (membership.role === "OWNER") {
    throw appError("The owner role cannot be changed here.", 403);
  }

  if (
    (membership.role === "ADMIN" || newRole === "ADMIN") &&
    auth.role !== "OWNER"
  ) {
    throw appError("Only the owner can manage admin roles.", 403);
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.firmMembership.update({
      where: {
        id: membership.id,
      },
      data: {
        role: newRole,
      },
      select: {
        id: true,
        role: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });

    await tx.auditLog.create({
      data: {
        firmId: auth.firmId,
        actorUserId: auth.userId,
        action: "EMPLOYEE_ROLE_CHANGED",
        entityType: "User",
        entityId: membership.userId,
        metadata: {
          previousRole: membership.role,
          newRole,
        },
        ipAddress: getIpAddress(req),
      },
    });

    return updated;
  });
}

// ==========================================
// REMOVE EMPLOYEE
// Uses FirmMembership ID
// ==========================================

export async function removeEmployee(employeeId, auth, req) {
  const membership = await prisma.firmMembership.findFirst({
    where: {
      id: employeeId,
      firmId: auth.firmId,
    },
    select: {
      id: true,
      userId: true,
      role: true,
    },
  });

  if (!membership) {
    throw appError("Employee not found in this firm.", 404);
  }

  if (membership.userId === auth.userId) {
    throw appError("You cannot remove yourself from the firm.", 400);
  }

  if (membership.role === "OWNER") {
    throw appError("The firm owner cannot be removed here.", 403);
  }

  if (membership.role === "ADMIN" && auth.role !== "OWNER") {
    throw appError("Only the owner can remove an admin.", 403);
  }

  await prisma.$transaction(async (tx) => {
    await tx.firmMembership.delete({
      where: {
        id: membership.id,
      },
    });

    await tx.auditLog.create({
      data: {
        firmId: auth.firmId,
        actorUserId: auth.userId,
        action: "EMPLOYEE_REMOVED",
        entityType: "User",
        entityId: membership.userId,
        metadata: {
          previousRole: membership.role,
        },
        ipAddress: getIpAddress(req),
      },
    });
  });
}

export async function getEmployeeWorkHistory(employeeId, firmId) {
  // Confirm that this employee belongs to the requested firm.
  const membership = await prisma.firmMembership.findFirst({
    where: {
      userId: employeeId,
      firmId,
    },
    select: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          isActive: true,
          createdAt: true,
        },
      },
      role: true,
      createdAt: true,
    },
  });

  if (!membership) {
    throw appError("Employee not found in this firm.", 404);
  }

  // Retrieve work performed by the employee.
  const history = await prisma.clientWorkHistory.findMany({
    where: {
      firmId,
      performedByUserId: employeeId,
    },
    orderBy: {
      createdAt: "desc",
    },
    include: {
      client: {
        select: {
          id: true,
          clientCode: true,
          name: true,
        },
      },
    },
  });

  // Retrieve assignments received or made by the employee.
  const assignments = await prisma.clientAssignment.findMany({
    where: {
      firmId,
      OR: [{ assignedToUserId: employeeId }, { assignedByUserId: employeeId }],
    },
    orderBy: {
      assignedAt: "desc",
    },
    include: {
      client: {
        select: {
          id: true,
          clientCode: true,
          name: true,
        },
      },
      assignedTo: {
        select: {
          id: true,
          fullName: true,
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

  // Retrieve audit events directly associated with this employee.
  const auditLogs = await prisma.auditLog.findMany({
    where: {
      firmId,
      entityType: "User",
      entityId: employeeId,
    },
    orderBy: {
      createdAt: "desc",
    },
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

  const workActivities = history.map((entry) => ({
    id: `work-${entry.id}`,
    source: "WORK_HISTORY",
    action: entry.action,
    description: entry.description || "Employee completed work.",
    client: entry.client,
    actor: { id: employeeId, fullName: membership.user.fullName },
    createdAt: entry.createdAt,
  }));

  const assignmentActivities = assignments.map((entry) => {
    const received = entry.assignedToUserId === employeeId;

    return {
      id: `assignment-${entry.id}`,
      source: "CLIENT_ASSIGNMENT",
      action: received
        ? "CLIENT_ASSIGNED_TO_EMPLOYEE"
        : "CLIENT_ASSIGNED_BY_EMPLOYEE",
      description: received
        ? `Assigned to ${membership.user.fullName} by ${entry.assignedBy?.fullName || "System"}.`
        : `Assigned to ${entry.assignedTo.fullName}.`,
      client: entry.client,
      actor: received
        ? entry.assignedBy
        : { id: employeeId, fullName: membership.user.fullName },
      createdAt: entry.assignedAt,
      endedAt: entry.endedAt,
      notes: entry.notes,
    };
  });

  const auditActivities = auditLogs.map((entry) => ({
    id: `audit-${entry.id}`,
    source: "AUDIT_LOG",
    action: entry.action,
    description: entry.action.replaceAll("_", " "),
    actor: entry.actor,
    createdAt: entry.createdAt,
    metadata: entry.metadata,
  }));

  const activityTimeline = [
    ...workActivities,
    ...assignmentActivities,
    ...auditActivities,
  ].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return {
    employee: membership.user,
    role: membership.role,
    joinedAt: membership.createdAt,
    count: history.length,
    history,
    activityTimeline,
    activityCount: activityTimeline.length,
  };
}
