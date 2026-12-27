import { Router } from "express";

import { healthRoutes } from "../modules/health/health.routes.js";
import { authRouter } from "../modules/auth/auth.routes.js";

const apiRouter = Router();

const v1Router = Router();

// Version 1 API routes
v1Router.use("/health", healthRoutes);
v1Router.use("/auth", authRouter);

// Mount version 1 routes
apiRouter.use("/v1", v1Router);

// Backward compatibility for the original health endpoint
apiRouter.use("/health", healthRoutes);

export { apiRouter };