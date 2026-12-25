import { prisma } from "../config/prisma.js";

async function testDatabaseConnection() {
  try {
    await prisma.$connect();

    const result = await prisma.$queryRaw`SELECT 1 AS connected`;

    console.log("==================================");
    console.log("NEON DATABASE CONNECTION SUCCESSFUL");
    console.log("==================================");
    console.log("Database response:", result);
  } catch (error) {
    console.error("==================================");
    console.error("DATABASE CONNECTION FAILED");
    console.error("==================================");
    console.error(error.message);

    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

testDatabaseConnection();