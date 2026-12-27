import { Router } from "express";

import {
  register,
  login,
  logout,
  logoutAll,
  me,
} from "./auth.controller.js";

import { requireAuth } from "./auth.middleware.js";
import { authRateLimiter } from "./auth.rate-limit.js";
import { requireTrustedOrigin } from "../../middleware/origin.middleware.js";

const authRouter = Router();

// Public registration and login endpoints.
authRouter.post(
  "/register",
  requireTrustedOrigin,
  authRateLimiter,
  register
);

authRouter.post(
  "/login",
  requireTrustedOrigin,
  authRateLimiter,
  login
);

// Authenticated session management endpoints.
authRouter.post(
  "/logout",
  requireTrustedOrigin,
  requireAuth,
  logout
);

authRouter.post(
  "/logout-all",
  requireTrustedOrigin,
  requireAuth,
  logoutAll
);

// Retrieve the current authenticated user's information.
authRouter.get(
  "/me",
  requireAuth,
  me
);

export { authRouter };