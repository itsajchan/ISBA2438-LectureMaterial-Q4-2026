import { prisma, toProduct } from "./prisma";

export async function listCategories() {
  const rows = await prisma.category.findMany({
    include: { _count: { select: { products: true } } },
    orderBy: { name: "asc" },
  });
  return rows.map((row) => ({
    name: row.name,
    emoji: row.emoji,
    productCount: row._count.products,
  }));
}

export async function getProductsByCategory(category: string, limit = 50) {
  const q = category.trim();
  if (!q) return [];
  const rows = await prisma.product.findMany({
    where: { category: { name: { equals: q, mode: "insensitive" } } },
    include: { category: true },
    orderBy: { name: "asc" },
    take: limit,
  });
  return rows.map(toProduct);
}
