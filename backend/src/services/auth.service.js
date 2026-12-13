import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { prisma } from "../config/database.js";

function createSlug(name) {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

  return `${base || "firm"}-${randomBytes(4).toString("hex")}`;
}

export async function registerFirm(data) {
  const { firmName, fullName, email, password } = data;

  if (Buffer.byteLength(password, "utf8") > 72) {
    const error = new Error("Password must not exceed 72 UTF-8 bytes.");
    error.statusCode = 400;
    throw error;
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingUser) {
    const error = new Error("An account with this email already exists.");
    error.statusCode = 409;
    throw error;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const slug = createSlug(firmName);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const firm = await tx.firm.create({
        data: {
          name: firmName,
          slug,
        },
        select: {
          id: true,
          name: true,
          slug: true,
          createdAt: true,
        },
      });

      const user = await tx.user.create({
        data: {
          email,
          fullName,
          passwordHash,
          isActive: true,
        },
        select: {
          id: true,
          email: true,
          fullName: true,
        },
      });

      await tx.firmMembership.create({
        data: {
          firmId: firm.id,
          userId: user.id,
          role: "OWNER",
        },
      });

      return { firm, user };
    });

    return result;
  } catch (error) {
    if (error.code === "P2002") {
      const conflict = new Error(
        "An account with this email already exists, or a unique value conflicts.",
      );
      conflict.statusCode = 409;
      throw conflict;
    }

    throw error;
  }
}
