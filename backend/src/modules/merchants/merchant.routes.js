import { Router } from "express";

import {
  submitMerchantApplication,
  listUserMerchants,
} from "./merchant.controller.js";

import { requireAuth } from "../auth/auth.middleware.js";
import { requireTrustedOrigin } from "../../middleware/origin.middleware.js";

const merchantRouter = Router();

merchantRouter.post(
  "/applications",
  requireTrustedOrigin,
  requireAuth,
  submitMerchantApplication
);

merchantRouter.get(
  "/",
  requireAuth,
  listUserMerchants
);

export { merchantRouter };