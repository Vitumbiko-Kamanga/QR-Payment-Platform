import { Router } from "express";

import {
  listCustomerCatalogue,
  listMerchantProducts,
  addMerchantProduct,
  editMerchantProduct,
  archiveMerchantProduct,
} from "./product.controller.js";

import { requireAuth } from "../auth/auth.middleware.js";

import { requireTrustedOrigin } from "../../middleware/origin.middleware.js";

import {
  requireMerchantMembership,
} from "../../middleware/authorization.middleware.js";

const productRouter = Router();

// Customer catalogue: any authenticated user, no merchant membership required.
productRouter.get(
  "/catalogue",
  requireAuth,
  listCustomerCatalogue
);

// List products: authenticated merchant members.
productRouter.get(
  "/merchants/:merchantId",
  requireAuth,
  requireMerchantMembership(),
  listMerchantProducts
);

// Create a product: OWNER and SUPERVISOR.
productRouter.post(
  "/merchants/:merchantId",
  requireTrustedOrigin,
  requireAuth,
  requireMerchantMembership(["OWNER", "SUPERVISOR"]),
  addMerchantProduct
);

// Archive a product: OWNER and SUPERVISOR.
productRouter.patch(
  "/merchants/:merchantId/:productId/archive",
  requireTrustedOrigin,
  requireAuth,
  requireMerchantMembership(["OWNER", "SUPERVISOR"]),
  archiveMerchantProduct
);

// Edit a product: OWNER and SUPERVISOR.
productRouter.patch(
  "/merchants/:merchantId/:productId",
  requireTrustedOrigin,
  requireAuth,
  requireMerchantMembership(["OWNER", "SUPERVISOR"]),
  editMerchantProduct
);

export { productRouter };