import "dotenv/config";

import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

const app = express();

const PORT = process.env.PORT || 5000;
const FRONTEND_URL =
  process.env.FRONTEND_URL || "http://localhost:5173";

// Security headers
app.use(helmet());

// Frontend access configuration
app.use(
  cors({
    origin: FRONTEND_URL,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Request logging
app.use(morgan("dev"));

// Parse JSON request bodies
app.use(express.json({ limit: "1mb" }));

// Basic welcome route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "QR Payment Platform API is running.",
    version: "1.0.0",
  });
});

// API health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    status: "healthy",
    message: "Backend API is operational.",
    timestamp: new Date().toISOString(),
  });
});

// Handle unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "The requested API endpoint was not found.",
  });
});

// Central error handler
app.use((err, req, res, next) => {
  console.error("Server error:", err.message);

  res.status(err.status || 500).json({
    success: false,
    message:
      process.env.NODE_ENV === "production"
        ? "An unexpected server error occurred."
        : err.message,
  });
});

// Start server
app.listen(PORT, () => {
  console.log("-----------------------------------------");
  console.log("QR PAYMENT PLATFORM BACKEND");
  console.log("-----------------------------------------");
  console.log(`Environment: ${process.env.NODE_ENV}`);
  console.log(`Server: http://localhost:${PORT}`);
  console.log(`Health: http://localhost:${PORT}/api/health`);
  console.log("-----------------------------------------");
});