import { Router } from "express";

import { healthRoutes } from "../modules/health/health.routes.js";
import { authRouter } from "../modules/auth/auth.routes.js";
import { merchantRouter } from "../modules/merchants/merchant.routes.js";
import { productRouter } from "../modules/products/product.routes.js";
import { orderRouter } from "../modules/orders/order.routes.js";

const apiRouter = Router();

const v1Router = Router();

// Version 1 API routes.
v1Router.use("/health", healthRoutes);
v1Router.use("/auth", authRouter);
v1Router.use("/merchants", merchantRouter);
v1Router.use("/products", productRouter);
v1Router.use("/orders", orderRouter);

// Mount version 1 routes.
apiRouter.use("/v1", v1Router);

// Backward compatibility for the original health endpoint.
apiRouter.use("/health", healthRoutes);

export { apiRouter };