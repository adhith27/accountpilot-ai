import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../config/database.js";

export async function loginUser(email, password) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      fullName: true,
      passwordHash: true,
      isActive: true,
      memberships: {
        select: {
          role: true,
          firm: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      },
    },
  });

  if (!user || !user.isActive) {
    return null;
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);

  if (!passwordMatches || user.memberships.length === 0) {
    return null;
  }

  // MVP: activate the first firm membership.
  // Multi-firm switching can be added later.
  const membership = user.memberships[0];

  const token = jwt.sign(
    {
      firmId: membership.firm.id,
    },
    process.env.JWT_SECRET,
    {
      subject: user.id,
      expiresIn: process.env.JWT_EXPIRES_IN || "30m",
      issuer: "accountpilot-ai",
      audience: "accountpilot-client",
    },
  );

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
    },
    firm: membership.firm,
    role: membership.role,
  };
}
