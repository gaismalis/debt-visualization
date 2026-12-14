import { addMonths, type Month } from "@/lib/month";
import { monthlyInterest } from "./interest";
import type { DebtMonth, SimInput, SimMonth, SimResult } from "./types";

export const MAX_MONTHS = 600;

type Working = {
  id: number;
  rateBp: number;
  minPaymentCents: number;
  priority: number;
  balance: number;
};

/** Pays `amount` across debts in the given order, never below 0. Returns what was paid per debt. */
function payInOrder(order: Working[], amount: number, paid: Map<number, number>): number {
  let remaining = amount;
  for (const d of order) {
    if (remaining <= 0) break;
    const owed = d.balance - (paid.get(d.id) ?? 0);
    if (owed <= 0) continue;
    const pay = Math.min(owed, remaining);
    paid.set(d.id, (paid.get(d.id) ?? 0) + pay);
    remaining -= pay;
  }
  return remaining;
}

/**
 * Month-by-month payoff simulation (see specs/payoff-simulation).
 * Each month: accrue interest → pay minimums → rest of budget by priority (with same-month
 * spill) → apply one-off extras → free money = income − bills − expenses − budget payments.
 */
export function simulate(input: SimInput): SimResult {
  const maxMonths = input.maxMonths ?? MAX_MONTHS;
  const debts: Working[] = input.debts
    .map((d) => ({
      id: d.id,
      rateBp: d.rateBp,
      minPaymentCents: d.minPaymentCents,
      priority: d.priority,
      balance: Math.max(0, d.balanceCents),
    }))
    .sort((a, b) => a.priority - b.priority || a.id - b.id);

  const extrasByMonth = new Map<Month, { label?: string; amountCents: number }[]>();
  for (const e of input.extras ?? []) {
    if (e.amountCents <= 0) continue;
    const list = extrasByMonth.get(e.month) ?? [];
    list.push({ label: e.label, amountCents: e.amountCents });
    extrasByMonth.set(e.month, list);
  }

  const baseFree = input.incomeCents - input.billsCents - input.expensesCents;
  const payoffMonth: Record<number, Month | null> = {};
  for (const d of debts) payoffMonth[d.id] = null;

  const months: SimMonth[] = [];
  let allotments: Map<number, number> | null = null; // release rule only
  let totalInterest = 0;
  let totalPaid = 0;
  let debtFreeMonth: Month | null = null;

  for (let i = 0; i < maxMonths; i++) {
    const active = debts.filter((d) => d.balance > 0);
    if (active.length === 0) break;
    const month = addMonths(input.startMonth, i);

    // 1. Interest.
    const starts = new Map(debts.map((d) => [d.id, d.balance]));
    const interest = new Map<number, number>();
    for (const d of active) {
      const int = monthlyInterest(d.balance, d.rateBp);
      interest.set(d.id, int);
      d.balance += int;
    }

    // 2–3. Payments from the monthly budget.
    const paid = new Map<number, number>();
    if (input.rule === "release" && allotments) {
      for (const d of active) {
        paid.set(d.id, Math.min(d.balance, allotments.get(d.id) ?? 0));
      }
    } else {
      let budget = input.budgetCents;
      for (const d of active) {
        if (budget <= 0) break;
        const pay = Math.min(d.minPaymentCents, d.balance, budget);
        paid.set(d.id, pay);
        budget -= pay;
      }
      payInOrder(active, budget, paid);
      if (input.rule === "release" && !allotments) {
        allotments = new Map(active.map((d) => [d.id, paid.get(d.id) ?? 0]));
      }
    }
    for (const d of active) d.balance -= paid.get(d.id) ?? 0;

    // 4. One-off extras.
    const extras = extrasByMonth.get(month) ?? [];
    const extraTotal = extras.reduce((s, e) => s + e.amountCents, 0);
    const extraPaid = new Map<number, number>();
    const extraUnused = payInOrder(active, extraTotal, extraPaid);
    for (const d of active) d.balance -= extraPaid.get(d.id) ?? 0;

    // 5. Bookkeeping.
    const debtMonths: DebtMonth[] = debts.map((d) => ({
      debtId: d.id,
      startBalanceCents: starts.get(d.id) ?? 0,
      interestCents: interest.get(d.id) ?? 0,
      paymentCents: paid.get(d.id) ?? 0,
      extraCents: extraPaid.get(d.id) ?? 0,
      endBalanceCents: d.balance,
    }));
    const debtPayments = debtMonths.reduce((s, d) => s + d.paymentCents, 0);
    const extraApplied = extraTotal - extraUnused;
    for (const dm of debtMonths) {
      totalInterest += dm.interestCents;
      if (dm.startBalanceCents > 0 && dm.endBalanceCents === 0) payoffMonth[dm.debtId] = month;
    }
    totalPaid += debtPayments + extraApplied;
    const totalBalance = debts.reduce((s, d) => s + d.balance, 0);
    if (totalBalance === 0) debtFreeMonth = month;

    months.push({
      month,
      debts: debtMonths,
      debtPaymentsCents: debtPayments,
      extraAppliedCents: extraApplied,
      extraUnusedCents: extraUnused,
      extraLabels: extras,
      freeMoneyCents: baseFree - debtPayments,
      totalBalanceCents: totalBalance,
    });
  }

  const notPaidOff = debts.some((d) => d.balance > 0);
  let nonCoveringDebtIds: number[] = [];
  if (notPaidOff && months.length > 0) {
    const last = months[months.length - 1];
    nonCoveringDebtIds = last.debts
      .filter((d) => d.endBalanceCents > 0 && d.paymentCents + d.extraCents <= d.interestCents)
      .map((d) => d.debtId);
    if (nonCoveringDebtIds.length === 0) {
      nonCoveringDebtIds = last.debts.filter((d) => d.endBalanceCents > 0).map((d) => d.debtId);
    }
  }

  return {
    months,
    debtFreeMonth,
    monthsToDebtFree: debtFreeMonth ? months.length : null,
    totalInterestCents: totalInterest,
    totalPaidCents: totalPaid,
    payoffMonth,
    notPaidOff,
    nonCoveringDebtIds,
  };
}
