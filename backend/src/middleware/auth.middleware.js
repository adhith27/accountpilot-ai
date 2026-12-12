import jwt from "jsonwebtoken";
import { prisma } from "../config/database.js";

const COOKIE_NAME = "accountpilot_token";

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: "accountpilot-ai",
      audience: "accountpilot-client",
    });

    if (!payload.sub || !payload.firmId) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication session.",
      });
    }

    const membership = await prisma.firmMembership.findUnique({
      where: {
        firmId_userId: {
          firmId: payload.firmId,
          userId: payload.sub,
        },
      },
      select: {
        role: true,
        firm: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            isActive: true,
          },
        },
      },
    });

    if (!membership || !membership.user.isActive) {
      return res.status(401).json({
        success: false,
        message: "Your account or firm membership is no longer active.",
      });
    }

    req.auth = {
      userId: membership.user.id,
      firmId: membership.firm.id,
      role: membership.role,
      user: membership.user,
      firm: membership.firm,
    };

    next();
  } catch (error) {
    if (
      error.name === "TokenExpiredError" ||
      error.name === "JsonWebTokenError"
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired session.",
      });
    }

    console.error("Authentication middleware error:", error);

    return res.status(500).json({
      success: false,
      message: "Authentication could not be verified.",
    });
  }
}

export { COOKIE_NAME };
