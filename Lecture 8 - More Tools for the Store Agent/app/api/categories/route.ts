import { connection } from "next/server";
import { listCategories } from "../../_lib/categories";

export async function GET() {
  await connection();
  const categories = await listCategories();
  return Response.json({ count: categories.length, categories });
}
