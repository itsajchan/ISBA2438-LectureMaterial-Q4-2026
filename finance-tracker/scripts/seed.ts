import { prisma, run } from "./db";

const YEAR = 2026;

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(2438);
const pick = <T>(items: readonly T[]): T =>
  items[Math.floor(rand() * items.length)] as T;
const between = (min: number, max: number): number =>
  min + rand() * (max - min);

type Draft = {
  occurredAt: Date;
  amount: number;
  category: "EXPENSES" | "BILLS" | "INBOUND";
  name: string;
  description: string | null;
};

function at(month: number, day: number, hour: number, minute = 0): Date {
  return new Date(Date.UTC(YEAR, month - 1, day, hour - 8, minute));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

const EXPENSE_TEMPLATES: {
  vendors: readonly string[];
  min: number;
  max: number;
  perMonth: number;
  description: string;
}[] = [
  {
    vendors: ["Safeway", "Trader Joe's", "Whole Foods", "Costco", "Lucky's"],
    min: 28,
    max: 165,
    perMonth: 6,
    description: "Groceries",
  },
  {
    vendors: ["Starbucks", "Philz Coffee", "Chipotle", "Sweetgreen", "Panera"],
    min: 9,
    max: 38,
    perMonth: 10,
    description: "Coffee & dining out",
  },
  {
    vendors: ["Shell", "Chevron", "76", "Costco Gas"],
    min: 32,
    max: 68,
    perMonth: 3,
    description: "Gas",
  },
  {
    vendors: ["Amazon", "Target", "Home Depot", "Best Buy"],
    min: 14,
    max: 140,
    perMonth: 3,
    description: "Household & shopping",
  },
  {
    vendors: ["Netflix", "AMC Theatres", "Steam", "Ticketmaster"],
    min: 12,
    max: 65,
    perMonth: 2,
    description: "Entertainment",
  },
  {
    vendors: ["CVS", "Walgreens", "Kaiser Pharmacy"],
    min: 8,
    max: 60,
    perMonth: 2,
    description: "Health & pharmacy",
  },
  {
    vendors: ["Uber", "Lyft", "VTA Clipper"],
    min: 6,
    max: 42,
    perMonth: 4,
    description: "Transit & rideshare",
  },
];

const BILLS: {
  name: string;
  day: number;
  min: number;
  max: number;
  description: string;
}[] = [
  { name: "Rent — Willow Glen Apartments", day: 1, min: 1850, max: 1850, description: "Monthly rent" },
  { name: "Comcast Xfinity", day: 5, min: 74, max: 89, description: "Internet bill" },
  { name: "T-Mobile", day: 12, min: 62, max: 68, description: "Phone bill" },
  { name: "PG&E", day: 15, min: 85, max: 210, description: "Electricity & gas" },
  { name: "San Jose Water", day: 20, min: 34, max: 58, description: "Water bill" },
  { name: "Netflix", day: 3, min: 15.99, max: 15.99, description: "Subscription" },
  { name: "Spotify", day: 8, min: 11.99, max: 11.99, description: "Subscription" },
  { name: "iCloud+", day: 8, min: 2.99, max: 2.99, description: "Storage subscription" },
  { name: "Geico Auto Insurance", day: 22, min: 118, max: 118, description: "Car insurance" },
];

const VENDOR_CLIENTS = [
  "Acme Analytics",
  "Brightpath Consulting",
  "Nova Web Studio",
  "Quartz Labs",
  "Meridian Marketing",
];

function buildDrafts(): Draft[] {
  const drafts: Draft[] = [];

  for (let week = 0; week < 26; week++) {
    const date = at(1, 9, 12);
    date.setUTCDate(date.getUTCDate() + week * 14);
    if (date.getUTCFullYear() > YEAR) break;
    drafts.push({
      occurredAt: date,
      amount: round2(between(4150, 4320)),
      category: "INBOUND",
      name: "W2 from Job",
      description: "Biweekly paycheck",
    });
  }

  for (let month = 1; month <= 12; month++) {
    for (const bill of BILLS) {
      drafts.push({
        occurredAt: at(month, bill.day, 9, Math.floor(between(0, 55))),
        amount: round2(between(bill.min, bill.max)),
        category: "BILLS",
        name: bill.name,
        description: bill.description,
      });
    }
  }

  const invoices = Math.floor(between(6, 11));
  for (let i = 0; i < invoices; i++) {
    drafts.push({
      occurredAt: at(
        Math.ceil(between(1, 12)),
        Math.ceil(between(1, 28)),
        14,
        Math.floor(between(0, 50))
      ),
      amount: round2(between(320, 1450)),
      category: "INBOUND",
      name: `Invoice — ${pick(VENDOR_CLIENTS)}`,
      description: "Freelance project payment",
    });
  }

  for (const template of EXPENSE_TEMPLATES) {
    for (let month = 1; month <= 12; month++) {
      const count = Math.round(template.perMonth + between(-1, 1.5));
      for (let i = 0; i < count; i++) {
        drafts.push({
          occurredAt: at(
            month,
            Math.ceil(between(1, 28)),
            Math.floor(between(7, 22)),
            Math.floor(between(0, 59))
          ),
          amount: round2(between(template.min, template.max)),
          category: "EXPENSES",
          name: pick(template.vendors),
          description: template.description,
        });
      }
    }
  }

  return drafts.sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
}

run(async () => {
  const drafts = buildDrafts();
  await prisma.cashFlow.deleteMany();
  await prisma.cashFlow.createMany({ data: drafts });

  const byCategory = await prisma.cashFlow.groupBy({
    by: ["category"],
    _count: true,
    _sum: { amount: true },
  });

  console.log(`Seeded ${drafts.length} cash flows across ${YEAR}:`);
  for (const row of byCategory) {
    console.log(
      `  ${row.category}: ${row._count} transactions, $${Number(row._sum.amount ?? 0).toFixed(2)} total`
    );
  }
});
