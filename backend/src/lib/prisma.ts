import { PrismaClient } from "@prisma/client";

// Single client per process; cached on globalThis so tsx watch restarts don't
// exhaust the database connection pool.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
