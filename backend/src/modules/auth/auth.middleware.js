import {
  getSessionCookieName,
  clearSessionCookie,
} from "./auth.utils.js";

import { getSessionByToken } from "./auth.service.js";

// Protect routes that require an authenticated user.
async function requireAuth(req, res, next) {
  try {
    const cookieName = getSessionCookieName();
    const token = req.cookies?.[cookieName];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication is required to access this resource.",
      });
    }

    const session = await getSessionByToken(token);

    if (!session) {
      clearSessionCookie(res);

      return res.status(401).json({
        success: false,
        message: "Your session is invalid or has expired. Please log in again.",
      });
    }

    // Make authenticated user and session available to route handlers.
    req.user = session.user;

    req.session = {
      id: session.id,
      expiresAt: session.expiresAt,
    };

    next();
  } catch (error) {
    next(error);
  }
}

export { requireAuth };