import { formatCents } from "@/lib/money";
import { compareMonths, isMonth, type Month } from "@/lib/month";
import { simulate } from "@/lib/sim/simulate";
import type { ExtraPayment, PaidOffRule, SimInput, SimResult } from "@/lib/sim/types";

export const SLIDER_STEP_CENTS = 1_000;

export type SandboxExtra = ExtraPayment & { id: string };
export type SandboxInputs = { budgetCents: number; rule: PaidOffRule; extras: SandboxExtra[] };

/** Defaults = the saved plan (so an untouched sandbox equals the real projection). */
export function defaultInputs(base: SimInput): SandboxInputs {
  return { budgetCents: base.budgetCents, rule: base.rule, extras: [] };
}

export function sliderRange(base: SimInput) {
  const min = base.debts
    .filter((d) => d.balanceCents > 0)
    .reduce((s, d) => s + d.minPaymentCents, 0);
  const available = base.incomeCents - base.billsCents - base.expensesCents;
  return { min, max: Math.max(min, available), step: SLIDER_STEP_CENTS };
}

export function runSandbox(base: SimInput, inputs: SandboxInputs): SimResult {
  return simulate({
    ...base,
    budgetCents: inputs.budgetCents,
    rule: inputs.rule,
    extras: inputs.extras.map(({ month, amountCents, label }) => ({ month, amountCents, label })),
  });
}

export type Comparison = { monthsDiff: number | null; interestDiffCents: number };

/** Positive monthsDiff = sooner than the real projection; positive interestDiff = less interest. */
type Comparable = Pick<SimResult, "monthsToDebtFree" | "totalInterestCents">;

export function compare(real: Comparable, sandbox: Comparable): Comparison {
  const monthsDiff =
    real.monthsToDebtFree !== null && sandbox.monthsToDebtFree !== null
      ? real.monthsToDebtFree - sandbox.monthsToDebtFree
      : null;
  return { monthsDiff, interestDiffCents: real.totalInterestCents - sandbox.totalInterestCents };
}

export function describeComparison(c: Comparison): { months: string; interest: string } {
  const months =
    c.monthsDiff === null
      ? "Not comparable"
      : c.monthsDiff === 0
        ? "Same payoff month"
        : `${Math.abs(c.monthsDiff)} month${Math.abs(c.monthsDiff) === 1 ? "" : "s"} ${c.monthsDiff > 0 ? "sooner" : "later"}`;
  const interest =
    c.interestDiffCents === 0
      ? "Same interest"
      : `${formatCents(Math.abs(c.interestDiffCents))} ${c.interestDiffCents > 0 ? "less" : "more"} interest`;
  return { months, interest };
}

export function validateExtra(
  raw: { month: string; amount: number | null; label: string },
  startMonth: Month,
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!isMonth(raw.month)) errors.month = "Choose a month.";
  else if (compareMonths(raw.month, startMonth) < 0) errors.month = "Choose a future month.";
  if (raw.amount === null || raw.amount <= 0)
    errors.amountCents = "Enter an amount greater than 0 with at most 2 decimals.";
  if (raw.label.length > 100) errors.label = "Label must be at most 100 characters.";
  return errors;
}

// ---------- persistence ----------
export const STORAGE_KEY = "dv-sandbox-v1";

export function loadInputs(
  storage: Pick<Storage, "getItem"> | undefined,
  fallback: SandboxInputs,
): SandboxInputs {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const v = JSON.parse(raw) as Partial<SandboxInputs>;
    if (
      typeof v.budgetCents !== "number" ||
      (v.rule !== "rollover" && v.rule !== "release") ||
      !Array.isArray(v.extras)
    ) {
      return fallback;
    }
    return {
      budgetCents: v.budgetCents,
      rule: v.rule,
      extras: v.extras.filter((e) => isMonth(e.month) && e.amountCents > 0),
    };
  } catch {
    return fallback;
  }
}
