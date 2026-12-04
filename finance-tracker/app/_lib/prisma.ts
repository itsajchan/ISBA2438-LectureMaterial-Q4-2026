import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import type { Prisma } from "../generated/prisma/client";
import type { CashFlow } from "../_data/cashflows";

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL is not set. Check your .env file.");
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma: PrismaClient =
  globalForPrisma.prisma ?? new PrismaClient({ adapter: new PrismaPg(url) });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export type CashFlowRow = Prisma.CashFlowModel;

export function toCashFlow(row: CashFlowRow): CashFlow {
  return {
    id: row.id,
    transactionId: row.transactionId,
    occurredAt: row.occurredAt.toISOString(),
    amount: Number(row.amount),
    category: row.category,
    name: row.name,
    description: row.description,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
