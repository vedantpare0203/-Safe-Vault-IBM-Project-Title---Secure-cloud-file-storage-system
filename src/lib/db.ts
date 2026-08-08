import { PrismaClient } from "@/generated/prisma/client";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";

// PrismaClient singleton for the app lifecycle.
// In development, Next.js hot-reloads clear the module cache on every change,
// so we store the client on `globalThis` to avoid exhausting connections.

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const createPrismaClient = () => {
  const connectionString = process.env.DATABASE_URL;
  const pool = new Pool({ connectionString });
  const adapter = new PrismaPg(pool);

  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development"
      ? ["query", "error", "warn"]
      : ["error"],
  });
};

export const prisma = globalForPrisma.prisma ?? createPrismaClient();


if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
