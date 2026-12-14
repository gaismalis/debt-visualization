/** Pure budget rules shared by server and client. */
import { monthlyInterest } from "@/lib/sim/interest";

export function lowMinimumWarning(d: {
  startBalanceCents: number;
  rateBp: number;
  minPaymentCents: number;
}) {
  if (d.minPaymentCents <= monthlyInterest(d.startBalanceCents, d.rateBp)) {
    return "The balance will not go down at the minimum payment alone.";
  }
  return undefined;
}

export type BudgetSummary = {
  incomeCents: number;
  billsCents: number;
  expensesCents: number;
  targetCents: number;
  freeMoneyCents: number;
  overspent: boolean;
};

export function summarize(input: {
  income: { amountCents: number }[];
  categories: { group: "bills" | "expenses"; amountCents: number }[];
  targetCents: number;
}): BudgetSummary {
  const sum = (xs: { amountCents: number }[]) => xs.reduce((s, x) => s + x.amountCents, 0);
  const incomeCents = sum(input.income);
  const billsCents = sum(input.categories.filter((c) => c.group === "bills"));
  const expensesCents = sum(input.categories.filter((c) => c.group === "expenses"));
  const freeMoneyCents = incomeCents - billsCents - expensesCents - input.targetCents;
  return {
    incomeCents,
    billsCents,
    expensesCents,
    targetCents: input.targetCents,
    freeMoneyCents,
    overspent: freeMoneyCents < 0,
  };
}
