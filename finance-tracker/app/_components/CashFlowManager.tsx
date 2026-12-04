"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CashFlow, CashFlowCategory } from "../_data/cashflows";
import { CATEGORIES } from "../_data/cashflows";

const CATEGORY_STYLES: Record<CashFlowCategory, string> = {
  EXPENSES: "bg-rose-100 text-rose-700",
  BILLS: "bg-amber-100 text-amber-700",
  INBOUND: "bg-emerald-100 text-emerald-700",
};

type FormState = {
  name: string;
  amount: string;
  category: CashFlowCategory;
  occurredAt: string;
  description: string;
};

type MonthBucket = {
  key: string;
  label: string;
  inflow: number;
  outflow: number;
  net: number;
  count: number;
};

function emptyForm(): FormState {
  return {
    name: "",
    amount: "",
    category: "EXPENSES",
    occurredAt: "",
    description: "",
  };
}

function toLocalInput(iso: string): string {
  const date = new Date(iso);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function formatMoney(amount: number): string {
  return amount.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}

function monthLabel(key: string): string {
  return new Date(`${key}-01T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    year: "2-digit",
  });
}

export default function CashFlowManager() {
  const [items, setItems] = useState<CashFlow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);

  const load = useCallback(() => {
    fetch("/api/cashflows", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Failed to load");
        setItems(data.cashFlows);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load");
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setEditingId(null);
    setForm(emptyForm());
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen, closeModal]);

  const months = useMemo<MonthBucket[]>(() => {
    const map = new Map<string, { inflow: number; outflow: number; count: number }>();
    for (const item of items) {
      const key = item.occurredAt.slice(0, 7);
      const bucket = map.get(key) ?? { inflow: 0, outflow: 0, count: 0 };
      if (item.category === "INBOUND") bucket.inflow += item.amount;
      else bucket.outflow += item.amount;
      bucket.count += 1;
      map.set(key, bucket);
    }
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, b]) => ({
        key,
        label: monthLabel(key),
        inflow: b.inflow,
        outflow: b.outflow,
        net: b.inflow - b.outflow,
        count: b.count,
      }));
  }, [items]);

  const visible = useMemo(
    () =>
      selectedMonth
        ? items.filter((item) => item.occurredAt.slice(0, 7) === selectedMonth)
        : items,
    [items, selectedMonth]
  );

  const totals = CATEGORIES.map((category) => ({
    category,
    total: visible
      .filter((item) => item.category === category)
      .reduce((sum, item) => sum + item.amount, 0),
  }));

  function startEdit(item: CashFlow) {
    setEditingId(item.id);
    setForm({
      name: item.name,
      amount: String(item.amount),
      category: item.category,
      occurredAt: toLocalInput(item.occurredAt),
      description: item.description ?? "",
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      name: form.name,
      amount: Number(form.amount),
      category: form.category,
      ...(form.occurredAt
        ? { occurredAt: new Date(form.occurredAt).toISOString() }
        : {}),
      description: form.description,
    };
    try {
      const res = await fetch(
        editingId ? `/api/cashflows/${editingId}` : "/api/cashflows",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Request failed");
      closeModal();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    try {
      const res = await fetch(`/api/cashflows/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Delete failed");
      }
      if (editingId === id) closeModal();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Cash Flows</h1>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
        >
          Add CashFlow Object
        </button>
      </div>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedMonth(null)}
          className={`min-w-16 shrink-0 rounded-lg border px-3 py-2 text-sm font-medium ${
            selectedMonth === null
              ? "border-zinc-900 bg-zinc-900 text-white"
              : "hover:bg-zinc-50"
          }`}
        >
          All
        </button>
        {months.map((month) => (
          <button
            key={month.key}
            type="button"
            onClick={() =>
              setSelectedMonth((m) => (m === month.key ? null : month.key))
            }
            className={`min-w-32 shrink-0 rounded-lg border p-3 text-left ${
              selectedMonth === month.key
                ? "border-zinc-900 bg-zinc-900 text-white"
                : "hover:bg-zinc-50"
            }`}
          >
            <div className="text-xs font-semibold uppercase tracking-wide">
              {month.label}
            </div>
            <div className="mt-1 text-sm font-semibold tabular-nums">
              {month.net >= 0 ? "+" : "−"}
              {formatMoney(Math.abs(month.net))}
            </div>
            <div
              className={`mt-0.5 text-[11px] tabular-nums ${
                selectedMonth === month.key
                  ? "text-zinc-300"
                  : "text-zinc-500"
              }`}
            >
              +{formatMoney(month.inflow)} / −{formatMoney(month.outflow)}
            </div>
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {totals.map(({ category, total }) => (
          <div key={category} className="rounded-lg border p-3">
            <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">
              {category}
            </div>
            <div className="mt-1 text-lg font-semibold tabular-nums">
              {formatMoney(total)}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <p className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-6 text-sm text-zinc-500">Loading…</p>
      ) : visible.length === 0 ? (
        <p className="mt-6 text-sm text-zinc-500">
          {selectedMonth
            ? "No cash flows in this month."
            : "No cash flows yet. Add your first one."}
        </p>
      ) : (
        <>
          <p className="mt-6 text-xs text-zinc-500">
            {visible.length} transaction{visible.length === 1 ? "" : "s"}
            {selectedMonth && ` in ${monthLabel(selectedMonth)}`}
          </p>
          <ul className="mt-2 divide-y rounded-lg border">
            {visible.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-4 px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{item.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${CATEGORY_STYLES[item.category]}`}
                    >
                      {item.category}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-zinc-500">
                    {new Date(item.occurredAt).toLocaleString()}
                    {item.description && ` — ${item.description}`}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`tabular-nums font-semibold ${item.category === "INBOUND" ? "text-emerald-600" : "text-zinc-900"}`}
                  >
                    {item.category === "INBOUND" ? "+" : "−"}
                    {formatMoney(item.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className="rounded-md border px-2 py-1 text-xs"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="rounded-md border border-red-200 px-2 py-1 text-xs text-red-600"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? "Edit cash flow" : "New cash flow"}
        >
          <div
            className="absolute inset-0 bg-black/50"
            onClick={closeModal}
            aria-hidden="true"
          />
          <form
            onSubmit={handleSubmit}
            className="relative z-10 w-full max-w-lg rounded-xl border bg-white p-5 shadow-xl dark:bg-zinc-900"
          >
            <h2 className="text-lg font-semibold">
              {editingId ? "Edit Cash Flow" : "New Cash Flow"}
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm">
                Name
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. W2 from Job"
                  className="rounded-md border px-3 py-2"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Amount
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.amount}
                  onChange={(e) =>
                    setForm({ ...form, amount: e.target.value })
                  }
                  placeholder="0.00"
                  className="rounded-md border px-3 py-2"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Category
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      category: e.target.value as CashFlowCategory,
                    })
                  }
                  className="rounded-md border px-3 py-2"
                >
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Date &amp; Time
                <input
                  type="datetime-local"
                  value={form.occurredAt}
                  onChange={(e) =>
                    setForm({ ...form, occurredAt: e.target.value })
                  }
                  className="rounded-md border px-3 py-2"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                Description
                <input
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Optional notes"
                  className="rounded-md border px-3 py-2"
                />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-md border px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {saving ? "Saving…" : editingId ? "Save changes" : "Add"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
