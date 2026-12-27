import "dotenv/config";

function validateEnvironment() {
  const nodeEnv = process.env.NODE_ENV || "development";
  const port = Number(process.env.PORT || 5000);
  const frontendUrl =
    process.env.FRONTEND_URL || "http://localhost:5173";

  const databaseUrl = process.env.DATABASE_URL;

  const allowedEnvironments = [
    "development",
    "test",
    "production",
  ];

  if (!allowedEnvironments.includes(nodeEnv)) {
    throw new Error(
      "NODE_ENV must be development, test, or production."
    );
  }

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a valid port between 1 and 65535.");
  }

  try {
    const frontend = new URL(frontendUrl);

    if (!["http:", "https:"].includes(frontend.protocol)) {
      throw new Error();
    }
  } catch {
    throw new Error("FRONTEND_URL must be a valid HTTP or HTTPS URL.");
  }

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not configured.");
  }

  try {
    const database = new URL(databaseUrl);

    if (
      !["postgres:", "postgresql:"].includes(database.protocol)
    ) {
      throw new Error();
    }
  } catch {
    throw new Error(
      "DATABASE_URL must be a valid PostgreSQL connection URL."
    );
  }

  return Object.freeze({
    nodeEnv,
    port,
    frontendUrl,
    databaseUrl,
  });
}

export const env = validateEnvironment();