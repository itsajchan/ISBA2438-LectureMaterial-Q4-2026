export function parseDate(value: unknown): Date | undefined {
  if (typeof value !== "string" || !value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function handlePrismaError(error: unknown): Response {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code: unknown }).code)
      : "";
  if (code === "P2002") {
    return Response.json(
      { error: "A cash flow with this transaction ID already exists" },
      { status: 409 }
    );
  }
  if (code === "P2025") {
    return Response.json({ error: "Cash flow not found" }, { status: 404 });
  }
  console.error(error);
  return Response.json({ error: "Something went wrong" }, { status: 500 });
}
