import { addMonths, formatMonth, type Month } from "@/lib/month";
import type { SimResult } from "@/lib/sim/types";

export type ChartMonth = {
  month: Month;
  kind: "actual" | "projected";
  billsCents: number;
  expensesCents: number;
  /** May be negative (overspent). */
  freeMoneyCents: number;
  /** Payments from income per debt id (one-off extras excluded). */
  debtPayments: Record<number, number>;
  /** End-of-month balance per debt id. */
  debtBalances: Record<number, number>;
  extras: { label?: string; amountCents: number }[];
};

export type ChartDebt = { id: number; name: string; priority: number };

export type BudgetContext = { incomeCents: number; billsCents: number; expensesCents: number };

/** Months shown after the debt-free month so the freed money is visible. */
export const TRAILING_MONTHS = 6;

export function chartMonthsFromSim(
  sim: SimResult,
  ctx: BudgetContext,
  kind: ChartMonth["kind"],
  trailingMonths = TRAILING_MONTHS,
): ChartMonth[] {
  const months: ChartMonth[] = sim.months.map((m) => ({
    month: m.month,
    kind,
    billsCents: ctx.billsCents,
    expensesCents: ctx.expensesCents,
    freeMoneyCents: m.freeMoneyCents,
    debtPayments: Object.fromEntries(m.debts.map((d) => [d.debtId, d.paymentCents])),
    debtBalances: Object.fromEntries(m.debts.map((d) => [d.debtId, d.endBalanceCents])),
    extras: m.extraLabels,
  }));
  if (sim.debtFreeMonth) {
    const last = months[months.length - 1];
    for (let i = 1; i <= trailingMonths; i++) {
      months.push({
        month: addMonths(sim.debtFreeMonth, i),
        kind,
        billsCents: ctx.billsCents,
        expensesCents: ctx.expensesCents,
        freeMoneyCents: ctx.incomeCents - ctx.billsCents - ctx.expensesCents,
        debtPayments: Object.fromEntries(Object.keys(last.debtPayments).map((id) => [id, 0])),
        debtBalances: Object.fromEntries(Object.keys(last.debtBalances).map((id) => [id, 0])),
        extras: [],
      });
    }
  }
  return months;
}

// ---------- stacking ----------

/** Categorical slots for debts (validated palette; slot 6 green is reserved for free money). */
export const DEBT_SLOTS = 6;
export const OTHER_DEBTS_KEY = "debt_other";

export type BandKey = string;
export type Band = { key: BandKey; label: string; colorVar: string; debtIds?: number[] };

/**
 * Bands in stacking order from the BOTTOM up (Recharts stacks in declaration order):
 * top-priority debt … lowest-priority debt, Free money, Expenses, Bills.
 * Debt colors follow the debt (by id), never its priority. Debts beyond the 6 color slots
 * fold into one "Other debts" band.
 */
export function bandsFor(debts: ChartDebt[]): Band[] {
  const byId = [...debts].sort((a, b) => a.id - b.id);
  const slotOf = new Map(byId.map((d, i) => [d.id, i]));
  const byPriority = [...debts].sort((a, b) => a.priority - b.priority || a.id - b.id);
  const bands: Band[] = [];
  const other: number[] = [];
  for (const d of byPriority) {
    const slot = slotOf.get(d.id)!;
    if (slot >= DEBT_SLOTS) other.push(d.id);
    else
      bands.push({
        key: `debt_${d.id}`,
        label: d.name,
        colorVar: `var(--viz-debt-${slot + 1})`,
        debtIds: [d.id],
      });
  }
  if (other.length)
    bands.push({
      key: OTHER_DEBTS_KEY,
      label: "Other debts",
      colorVar: "var(--viz-other)",
      debtIds: other,
    });
  bands.push(
    { key: "free", label: "Free money", colorVar: "var(--viz-free)" },
    { key: "expenses", label: "Expenses", colorVar: "var(--viz-expenses)" },
    { key: "bills", label: "Bills", colorVar: "var(--viz-bills)" },
  );
  return bands;
}

export type ChartRow = {
  month: Month;
  label: string;
  kind: ChartMonth["kind"];
  /** Euro values (not cents) for the axis. */
  [key: string]: number | string;
};

/** Converts months to Recharts rows; negative free money becomes the `overspent` band below zero. */
export function stackRows(months: ChartMonth[], debts: ChartDebt[]): ChartRow[] {
  const bands = bandsFor(debts);
  return months.map((m) => {
    const row: ChartRow = { month: m.month, label: formatMonth(m.month), kind: m.kind };
    for (const b of bands) {
      if (b.debtIds)
        row[b.key] = b.debtIds.reduce((s, id) => s + (m.debtPayments[id] ?? 0), 0) / 100;
    }
    row.free = Math.max(0, m.freeMoneyCents) / 100;
    // Recharts' "sign" stacking treats 0 as positive and would stack this band on top of the
    // positive bands; a negligible negative value keeps it anchored at the zero line.
    row.overspent = m.freeMoneyCents < 0 ? m.freeMoneyCents / 100 : -1e-9;
    row.expenses = m.expensesCents / 100;
    row.bills = m.billsCents / 100;
    return row;
  });
}

/** Round y-axis ticks covering [min, max] (euros). */
export function niceTicks(min: number, max: number, target = 5): number[] {
  const span = Math.max(1, max - Math.min(0, min));
  const raw = span / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const lo = Math.floor(Math.min(0, min) / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}
