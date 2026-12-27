import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";

import { env } from "./config/env.js";
import { apiRouter } from "./routes/index.js";
import { notFound } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

// Security headers
app.use(helmet());

// Cross-origin resource sharing
app.use(
  cors({
    origin: env.frontendUrl,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "X-CSRF-Token"],
  })
);

// Request logging
app.use(morgan("dev"));

// Request body parsing
app.use(express.json({ limit: "1mb" }));

// Parse cookies sent by the browser
app.use(cookieParser());

// Root endpoint
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "QR Payment Platform API is running.",
    version: "1.0.0",
  });
});

// Central API routes
app.use("/api", apiRouter);

// Handle routes that do not exist
app.use(notFound);

// Centralized error handler (must remain last)
app.use(errorHandler);

export { app };