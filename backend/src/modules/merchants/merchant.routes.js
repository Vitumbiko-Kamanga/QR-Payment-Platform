import { Router } from "express";

import {
  submitMerchantApplication,
  listUserMerchants,
  listPendingMerchantApplications,
  approveMerchantApplication,
  rejectMerchantApplication,
} from "./merchant.controller.js";

import { requireAuth } from "../auth/auth.middleware.js";
import { requireTrustedOrigin } from "../../middleware/origin.middleware.js";

import {
  requirePlatformAdmin,
} from "../../middleware/authorization.middleware.js";

const merchantRouter = Router();

// Submit a merchant application.
merchantRouter.post(
  "/applications",
  requireTrustedOrigin,
  requireAuth,
  submitMerchantApplication
);

// Platform administrator merchant application management.
merchantRouter.get(
  "/admin/applications",
  requireAuth,
  requirePlatformAdmin,
  listPendingMerchantApplications
);

merchantRouter.post(
  "/admin/applications/:merchantId/approve",
  requireTrustedOrigin,
  requireAuth,
  requirePlatformAdmin,
  approveMerchantApplication
);

merchantRouter.post(
  "/admin/applications/:merchantId/reject",
  requireTrustedOrigin,
  requireAuth,
  requirePlatformAdmin,
  rejectMerchantApplication
);

// Retrieve merchants belonging to the authenticated user.
merchantRouter.get(
  "/",
  requireAuth,
  listUserMerchants
);

export { merchantRouter };