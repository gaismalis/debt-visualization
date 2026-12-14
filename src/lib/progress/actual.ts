import { compareMonths, type Month, monthRange } from "@/lib/month";
import { monthlyInterest } from "@/lib/sim/interest";

export type ActualDebt = { id: number; startBalanceCents: number; rateBp: number };
export type LoggedPayment = {
  id?: number;
  debtId: number;
  month: Month;
  amountCents: number;
  kind: "regular" | "extra";
};
export type Correction = { debtId: number; month: Month; balanceCents: number };

export type ActualDebtMonth = {
  debtId: number;
  startBalanceCents: number;
  interestCents: number;
  regularCents: number;
  extraCents: number;
  /** Balance after payments, before any correction. */
  computedEndCents: number;
  endBalanceCents: number;
  corrected: boolean;
  /** Past month with a balance but no payment logged. */
  missed: boolean;
};

export type ActualMonth = { month: Month; debts: ActualDebtMonth[] };

export type ActualResult = {
  months: ActualMonth[];
  /** Balance per debt at the end of the last computed month (start balances if none). */
  balances: Record<number, number>;
  paidOffMonth: Record<number, Month | null>;
};

/**
 * Real balances month by month from plan start through `throughMonth` (inclusive):
 * previous balance + interest (same rule as the simulation) − payments logged for that month;
 * a correction for a month replaces the computed balance.
 */
export function computeActual(input: {
  planStartMonth: Month;
  throughMonth: Month;
  currentMonth: Month;
  debts: ActualDebt[];
  payments: LoggedPayment[];
  corrections: Correction[];
}): ActualResult {
  const balances: Record<number, number> = {};
  const paidOffMonth: Record<number, Month | null> = {};
  for (const d of input.debts) {
    balances[d.id] = d.startBalanceCents;
    paidOffMonth[d.id] = null;
  }

  const key = (debtId: number, month: Month) => `${debtId}|${month}`;
  const paid = new Map<string, { regular: number; extra: number; any: boolean }>();
  for (const p of input.payments) {
    const k = key(p.debtId, p.month);
    const cur = paid.get(k) ?? { regular: 0, extra: 0, any: false };
    if (p.kind === "regular") cur.regular += p.amountCents;
    else cur.extra += p.amountCents;
    cur.any = true;
    paid.set(k, cur);
  }
  const corrections = new Map(
    input.corrections.map((c) => [key(c.debtId, c.month), c.balanceCents]),
  );

  const months: ActualMonth[] = [];
  for (const month of monthRange(input.planStartMonth, input.throughMonth)) {
    const debts: ActualDebtMonth[] = input.debts.map((d) => {
      const start = balances[d.id];
      const p = paid.get(key(d.id, month)) ?? { regular: 0, extra: 0, any: false };
      const interest = monthlyInterest(start, d.rateBp);
      const computedEnd = Math.max(0, start + interest - p.regular - p.extra);
      const correction = corrections.get(key(d.id, month));
      const end = correction ?? computedEnd;
      balances[d.id] = end;
      if (start > 0 && end === 0 && paidOffMonth[d.id] === null) paidOffMonth[d.id] = month;
      if (end > 0) paidOffMonth[d.id] = null; // reactivated (e.g. a payment was deleted)
      return {
        debtId: d.id,
        startBalanceCents: start,
        interestCents: interest,
        regularCents: p.regular,
        extraCents: p.extra,
        computedEndCents: computedEnd,
        endBalanceCents: end,
        corrected: correction !== undefined,
        missed: start > 0 && !p.any && compareMonths(month, input.currentMonth) < 0,
      };
    });
    months.push({ month, debts });
  }
  return { months, balances, paidOffMonth };
}

/** Last month that has a logged payment or correction (the end of the "actual" period). */
export function lastActualMonth(
  payments: { month: Month }[],
  corrections: { month: Month }[],
): Month | null {
  let last: Month | null = null;
  for (const x of [...payments, ...corrections]) {
    if (last === null || compareMonths(x.month, last) > 0) last = x.month;
  }
  return last;
}
