import { type ChartDebt, type ChartMonth, chartMonthsFromSim } from "@/lib/chart/series";
import { simulate } from "@/lib/sim/simulate";

export const fixtureDebts: ChartDebt[] = [
  { id: 1, name: "Credit card", priority: 1 },
  { id: 2, name: "Car loan", priority: 2 },
  { id: 3, name: "Phone", priority: 3 },
];

/** 3 actual months then a projection with a "Sold car" lump sum and one overspent month. */
export function fixtureMonths(): ChartMonth[] {
  const ctx = { incomeCents: 300_000, billsCents: 100_000, expensesCents: 60_000 };
  const sim = simulate({
    startMonth: "2027-01",
    debts: [
      {
        id: 1,
        name: "Credit card",
        balanceCents: 250_000,
        rateBp: 1999,
        minPaymentCents: 7_500,
        priority: 1,
      },
      {
        id: 2,
        name: "Car loan",
        balanceCents: 800_000,
        rateBp: 750,
        minPaymentCents: 20_000,
        priority: 2,
      },
      {
        id: 3,
        name: "Phone",
        balanceCents: 60_000,
        rateBp: 0,
        minPaymentCents: 5_000,
        priority: 3,
      },
    ],
    ...ctx,
    budgetCents: 80_000,
    rule: "rollover",
    extras: [{ month: "2027-08", amountCents: 300_000, label: "Sold car" }],
  });
  const months = chartMonthsFromSim(sim, ctx, "projected");
  return months.map((m, i) => {
    const month = { ...m, kind: (i < 3 ? "actual" : "projected") as ChartMonth["kind"] };
    if (i === 1) {
      // One overspent actual month: 1,800.00 paid toward debts from 3,000.00 income.
      month.debtPayments = { ...m.debtPayments, 1: m.debtPayments[1] + 100_000 };
      month.freeMoneyCents = m.freeMoneyCents - 100_000;
    }
    return month;
  });
}
