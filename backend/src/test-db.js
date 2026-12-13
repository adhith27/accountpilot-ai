import { prisma } from "./config/database.js";

try {
  await prisma.$connect();
  console.log("SUCCESS: Connected to AccountPilot PostgreSQL database!");

  const result =
    await prisma.$queryRaw`SELECT current_database() AS database, current_timestamp AS time`;
  console.log(result);
} catch (error) {
  console.error("DATABASE CONNECTION FAILED:");
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
