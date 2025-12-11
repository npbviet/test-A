// utils/database.ts
import { PrismaClient } from "@prisma/client";

// Singleton pattern để tránh tạo nhiều PrismaClient instances
let prisma: PrismaClient | null = null;

export const getPrismaClient = (): PrismaClient => {
  if (!prisma) {
    prisma = new PrismaClient({
      log:
        process.env.NODE_ENV === "development"
          ? ["query", "error", "warn"]
          : ["error"],
    });

    // Handle graceful shutdown
    process.on("beforeExit", async () => {
      await prisma?.$disconnect();
    });
  }

  return prisma;
};

// Helper để disconnect khi cần
export const disconnectPrisma = async (): Promise<void> => {
  if (prisma) {
    await prisma.$disconnect();
    prisma = null;
  }
};
