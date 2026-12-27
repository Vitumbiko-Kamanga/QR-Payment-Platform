import { app } from "./app.js";
import { env } from "./config/env.js";

const server = app.listen(env.port, () => {
  console.log("-----------------------------------------");
  console.log("QR PAYMENT PLATFORM BACKEND");
  console.log("-----------------------------------------");
  console.log(`Environment: ${env.nodeEnv}`);
  console.log(`Server: http://localhost:${env.port}`);
  console.log(`Health: http://localhost:${env.port}/api/health`);
  console.log("-----------------------------------------");
});

// Handle unexpected server errors
server.on("error", (error) => {
  console.error("HTTP server error:", error.message);
  process.exit(1);
});

// Graceful shutdown
function shutdown(signal) {
  console.log(`\n${signal} received. Shutting down server...`);

  server.close(() => {
    console.log("HTTP server closed successfully.");
    process.exit(0);
  });

  setTimeout(() => {
    console.error("Forced shutdown after timeout.");
    process.exit(1);
  }, 10000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));