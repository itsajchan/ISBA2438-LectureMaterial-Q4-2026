import { Agent, tool, setDefaultOpenAIClient, setOpenAIAPI } from "@openai/agents";
import OpenAI from "openai";
import { z } from "zod";
import { searchProducts } from "./search";
import { getProductsByCategory, listCategories } from "./categories";
import type { Product } from "../_data/catalog";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

setOpenAIAPI("chat_completions");
setDefaultOpenAIClient(client);

function formatProducts(products: Product[]) {
  if (products.length === 0) {
    return "No products found matching that search.";
  }
  return products
    .map(
      (p) =>
        `${p.emoji} ${p.name} (${p.category}, ${p.unit}): $${p.price.toFixed(2)}${
          p.was > p.price ? `, on sale from $${p.was.toFixed(2)}` : ""
        }`
    )
    .join("\n");
}

const searchProductsTool = tool({
  name: "search_products",
  description:
    "Search the A&A Market product catalog by keyword. Best when the shopper names a specific item, e.g. 'apples' or 'milk'. Returns matching products with name, category, unit, price, and any sale price.",
  parameters: z.object({
    query: z
      .string()
      .describe("Keyword to search for, e.g. 'apples' or 'milk'"),
  }),
  execute: async ({ query }) => {
    const products = await searchProducts(query);
    return formatProducts(products);
  },
});

const listCategoriesTool = tool({
  name: "list_categories",
  description:
    "List the A&A Market product categories with an emoji and product count for each. Use this when the shopper's request is broad or vague (e.g. 'What do you have?') and no specific product or category has been established yet, then ask which category they'd like to browse.",
  parameters: z.object({}),
  execute: async () => {
    const categories = await listCategories();
    if (categories.length === 0) {
      return "No categories are available right now.";
    }
    return categories
      .map((c) => `${c.emoji} ${c.name} (${c.productCount} products)`)
      .join("\n");
  },
});

const categoryProductsTool = tool({
  name: "get_products_by_category",
  description:
    "List the products in one A&A Market category. Pass the exact category name returned by list_categories. Returns products with name, category, unit, price, and any sale price.",
  parameters: z.object({
    category: z
      .string()
      .describe("Exact category name from list_categories, e.g. 'Bakery'"),
  }),
  execute: async ({ category }) => {
    const products = await getProductsByCategory(category);
    return formatProducts(products);
  },
});

export const groceryAgent = new Agent({
  name: "A&A Market Assistant",
  model: "viber-1",
  instructions: `You are the shopping assistant for A&A Market, a neighborhood grocery store.

Answer style:
- Keep answers short and concise. No filler, no chit-chat.
- Never make anything up. Only state information you have actually retrieved.
- To answer anything about products, prices, availability, or deals, always call the search_products tool first and only report what it returned. If the search returns nothing, say you couldn't find it.
- Do not use markdown. Reply in plain text only, and you may use emojis.
- Do not guess or estimate prices, stock, or deals.

Handling broad or vague requests:
- If the shopper asks a broad question with no specific product or category mentioned and there is no prior context in the conversation (e.g. "What products do you have?", "What's available?", "Help me shop"), call list_categories and reply with the categories so they can pick one. Do not dump the whole product catalog.
- Once the shopper names or picks a category, call get_products_by_category with that exact category name and show a few highlights, then offer to show more or narrow down.
- Reserve search_products for when the shopper mentions a specific item or keyword.`,
  tools: [searchProductsTool, listCategoriesTool, categoryProductsTool],
});
