import { connection } from "next/server";
import { prisma, toCashFlow } from "../../_lib/prisma";
import { handlePrismaError, parseDate } from "../../_lib/cashflow-helpers";
import { isCategory } from "../../_data/cashflows";

export async function GET(request: Request) {
  await connection();
  const category = new URL(request.url).searchParams.get("category");
  const rows = await prisma.cashFlow.findMany({
    where: isCategory(category) ? { category } : undefined,
    orderBy: { occurredAt: "desc" },
  });
  return Response.json({ count: rows.length, cashFlows: rows.map(toCashFlow) });
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const errors: string[] = [];
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const amount = Number(body.amount);
  const occurredAt = parseDate(body.occurredAt);

  if (!name) errors.push("name is required");
  if (!Number.isFinite(amount)) errors.push("amount must be a number");
  if (!isCategory(body.category)) {
    errors.push("category must be one of EXPENSES, BILLS, INBOUND");
  }
  if (body.occurredAt !== undefined && !occurredAt) {
    errors.push("occurredAt must be an ISO date-time string");
  }
  if (errors.length > 0) {
    return Response.json({ error: errors.join("; ") }, { status: 400 });
  }

  try {
    const created = await prisma.cashFlow.create({
      data: {
        name,
        amount,
        category: body.category as "EXPENSES" | "BILLS" | "INBOUND",
        occurredAt: occurredAt ?? new Date(),
        description:
          typeof body.description === "string" && body.description.trim()
            ? body.description.trim()
            : null,
        transactionId:
          typeof body.transactionId === "string" && body.transactionId.trim()
            ? body.transactionId.trim()
            : undefined,
      },
    });
    return Response.json({ cashFlow: toCashFlow(created) }, { status: 201 });
  } catch (error) {
    return handlePrismaError(error);
  }
}
