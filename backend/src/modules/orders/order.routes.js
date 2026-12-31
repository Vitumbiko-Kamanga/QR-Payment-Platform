import { Router } from "express";

import {
  listMerchantOrdersController,
  getMerchantOrderController,
  updateMerchantOrderFulfilmentController,
} from "./order.controller.js";

import {
  listCustomerOrdersController,
  getCustomerOrderController,
} from "./customer-order.controller.js";

import {
  createCustomerCheckoutController,
} from "./customer-checkout.controller.js";

import { requireAuth } from "../auth/auth.middleware.js";

import { requireTrustedOrigin } from "../../middleware/origin.middleware.js";

import {
  requireMerchantMembership,
} from "../../middleware/authorization.middleware.js";

const orderRouter = Router();

// Create customer orders from the authenticated customer's cart.
orderRouter.post(
  "/customer",
  requireTrustedOrigin,
  requireAuth,
  createCustomerCheckoutController
);

// List authenticated customer's own orders.
orderRouter.get(
  "/customer",
  requireAuth,
  listCustomerOrdersController
);

// Retrieve one order belonging to the authenticated customer.
orderRouter.get(
  "/customer/:orderId",
  requireAuth,
  getCustomerOrderController
);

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