import { connection } from "next/server";
import { prisma, toCashFlow } from "../../../_lib/prisma";
import { handlePrismaError, parseDate } from "../../../_lib/cashflow-helpers";
import { isCategory } from "../../../_data/cashflows";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/cashflows/[id]">
) {
  await connection();
  const { id } = await ctx.params;
  const row = await prisma.cashFlow.findUnique({ where: { id } });
  if (!row) {
    return Response.json({ error: "Cash flow not found" }, { status: 404 });
  }
  return Response.json({ cashFlow: toCashFlow(row) });
}

export async function PUT(
  request: Request,
  ctx: RouteContext<"/api/cashflows/[id]">
) {
  await connection();
  const { id } = await ctx.params;
  const current = await prisma.cashFlow.findUnique({ where: { id } });
  if (!current) {
    return Response.json({ error: "Cash flow not found" }, { status: 404 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const data: {
    name?: string;
    amount?: number;
    category?: "EXPENSES" | "BILLS" | "INBOUND";
    occurredAt?: Date;
    description?: string | null;
    transactionId?: string;
  } = {};

  const errors: string[] = [];

  if (body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) errors.push("name cannot be empty");
    else data.name = name;
  }
  if (body.amount !== undefined) {
    const amount = Number(body.amount);
    if (!Number.isFinite(amount)) errors.push("amount must be a number");
    else data.amount = amount;
  }
  if (body.category !== undefined) {
    if (!isCategory(body.category)) {
      errors.push("category must be one of EXPENSES, BILLS, INBOUND");
    } else {
      data.category = body.category;
    }
  }
  if (body.occurredAt !== undefined) {
    const occurredAt = parseDate(body.occurredAt);
    if (!occurredAt) errors.push("occurredAt must be an ISO date-time string");
    else data.occurredAt = occurredAt;
  }
  if (body.description !== undefined) {
    data.description =
      typeof body.description === "string" && body.description.trim()
        ? body.description.trim()
        : null;
  }
  if (body.transactionId !== undefined) {
    const transactionId =
      typeof body.transactionId === "string" ? body.transactionId.trim() : "";
    if (!transactionId) errors.push("transactionId cannot be empty");
    else data.transactionId = transactionId;
  }

  if (errors.length > 0) {
    return Response.json({ error: errors.join("; ") }, { status: 400 });
  }

  try {
    const updated = await prisma.cashFlow.update({ where: { id }, data });
    return Response.json({ cashFlow: toCashFlow(updated) });
  } catch (error) {
    return handlePrismaError(error);
  }
}

export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/cashflows/[id]">
) {
  await connection();
  const { id } = await ctx.params;
  const existing = await prisma.cashFlow.findUnique({ where: { id } });
  if (!existing) {
    return Response.json({ error: "Cash flow not found" }, { status: 404 });
  }
  await prisma.cashFlow.delete({ where: { id } });
  return Response.json({ deleted: id });
}
