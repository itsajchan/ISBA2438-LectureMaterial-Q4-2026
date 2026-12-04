export const CATEGORIES = ["EXPENSES", "BILLS", "INBOUND"] as const;

export type CashFlowCategory = (typeof CATEGORIES)[number];

export type CashFlow = {
  id: string;
  transactionId: string;
  occurredAt: string;
  amount: number;
  category: CashFlowCategory;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
};

export function isCategory(value: unknown): value is CashFlowCategory {
  return (
    typeof value === "string" && (CATEGORIES as readonly string[]).includes(value)
  );
}
