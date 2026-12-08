import prisma from "./prisma";

async function testDatabaseConnection() {
  try {
    await prisma.$connect();

    console.log("Database connected successfully! 🎉");

    // Check that PostgreSQL can execute a query
    await prisma.$queryRaw`SELECT 1`;

    console.log("Database query executed successfully!");
  } catch (error) {
    console.error("Database connection failed:", error);
  } finally {
    await prisma.$disconnect();
  }
}

testDatabaseConnection();
