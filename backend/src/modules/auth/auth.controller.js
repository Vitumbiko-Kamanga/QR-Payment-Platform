import { Prisma } from "../../../generated/prisma/client.ts";

import {
  registerUser,
  authenticateUser,
} from "./auth.account.service.js";

import {
  createSession,
  revokeSession,
  revokeAllUserSessions,
} from "./auth.service.js";

import {
  getSessionCookieName,
  setSessionCookie,
  clearSessionCookie,
} from "./auth.utils.js";

import {
  registerSchema,
  loginSchema,
} from "./auth.validation.js";

// Register a new user and create an authenticated session.
async function register(req, res, next) {
  try {
    const validation = registerSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Please correct the registration details.",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const user = await registerUser(validation.data);

    const { token } = await createSession(user.id);

    setSessionCookie(res, token);

    return res.status(201).json({
      success: true,
      message: "Your account has been created successfully.",
      data: {
        user,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return res.status(409).json({
        success: false,
        message: "An account with that email address or phone number already exists.",
      });
    }

    next(error);
  }
}

// Authenticate an existing user and create a session.
async function login(req, res, next) {
  try {
    const validation = loginSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid login details.",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const user = await authenticateUser(
      validation.data.email,
      validation.data.password
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const { token } = await createSession(user.id);

    setSessionCookie(res, token);

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      data: {
        user,
      },
    });
  } catch (error) {
    next(error);
  }
}

// Log out the current user and revoke the current session.
async function logout(req, res, next) {
  try {
    const cookieName = getSessionCookieName();
    const token = req.cookies?.[cookieName];

    if (token) {
      await revokeSession(token);
    }

    clearSessionCookie(res);

    return res.status(200).json({
      success: true,
      message: "You have been logged out successfully.",
    });
  } catch (error) {
    next(error);
  }
}

// Revoke all sessions belonging to the authenticated user.
async function logoutAll(req, res, next) {
  try {
    const revokedCount = await revokeAllUserSessions(req.user.id);

    clearSessionCookie(res);

    return res.status(200).json({
      success: true,
      message: "All active sessions have been logged out.",
      data: {
        revokedSessions: revokedCount,
      },
    });
  } catch (error) {
    next(error);
  }
}

// Return the authenticated user's public information.
async function me(req, res) {
  return res.status(200).json({
    success: true,
    data: {
      user: req.user,
      session: {
        expiresAt: req.session.expiresAt,
      },
    },
  });
}

export {
  register,
  login,
  logout,
  logoutAll,
  me,
};