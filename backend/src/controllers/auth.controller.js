import { registerSchema } from "../validators/auth.validator.js";
import { registerFirm } from "../services/auth.service.js";
import { loginSchema } from "../validators/login.validator.js";
import { loginUser } from "../services/auth-session.service.js";
import { COOKIE_NAME } from "../middleware/auth.middleware.js";

export async function register(req, res) {
  const validation = registerSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid registration information.",
      errors: validation.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  try {
    const { firm, user } = await registerFirm(validation.data);

    return res.status(201).json({
      success: true,
      message: "Firm registered successfully.",
      data: {
        firm,
        user: {
          ...user,
          role: "OWNER",
        },
      },
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Firm registration failed:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to complete registration.",
    });
  }
}

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: 30 * 60 * 1000,
};

export async function login(req, res) {
  const validation = loginSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid login information.",
    });
  }

  if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET is not configured.");

    return res.status(500).json({
      success: false,
      message: "Authentication is not configured.",
    });
  }

  try {
    const result = await loginUser(
      validation.data.email,
      validation.data.password,
    );

    if (!result) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    res.cookie(COOKIE_NAME, result.token, cookieOptions);

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      data: {
        user: result.user,
        firm: result.firm,
        role: result.role,
      },
    });
  } catch (error) {
    console.error("Login failed:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to complete login.",
    });
  }
}

export function logout(req, res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  return res.status(200).json({
    success: true,
    message: "Logout successful.",
  });
}

export function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    data: {
      user: req.auth.user,
      firm: req.auth.firm,
      role: req.auth.role,
    },
  });
}
