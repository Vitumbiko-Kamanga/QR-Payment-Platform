import { Router } from "express";

import {
  listMerchantOrdersController,
  getMerchantOrderController,
  updateMerchantOrderFulfilmentController,
} from "./order.controller.js";

import { requireAuth } from "../auth/auth.middleware.js";

import { requireTrustedOrigin } from "../../middleware/origin.middleware.js";

import {
  requireMerchantMembership,
} from "../../middleware/authorization.middleware.js";

const orderRouter = Router();

// List merchant orders: all active merchant membership roles.
orderRouter.get(
  "/merchants/:merchantId",
  requireAuth,
  requireMerchantMembership(),
  listMerchantOrdersController
);

// Retrieve one merchant order: all active merchant membership roles.
orderRouter.get(
  "/merchants/:merchantId/:orderId",
  requireAuth,
  requireMerchantMembership(),
  getMerchantOrderController
);

// Update order fulfilment: OWNER, CASHIER and SUPERVISOR.
orderRouter.patch(
  "/merchants/:merchantId/:orderId/fulfilment",
  requireTrustedOrigin,
  requireAuth,
  requireMerchantMembership(["OWNER", "CASHIER", "SUPERVISOR"]),
  updateMerchantOrderFulfilmentController
);

export { orderRouter };