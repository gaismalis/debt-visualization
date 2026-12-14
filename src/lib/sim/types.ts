import type { Month } from "@/lib/month";

export type PaidOffRule = "rollover" | "release";

export type SimDebt = {
  id: number;
  name: string;
  /** Balance at the start of the first simulated month, in cents. */
  balanceCents: number;
  rateBp: number;
  minPaymentCents: number;
  /** 1 = paid first. */
  priority: number;
};

export type ExtraPayment = { month: Month; amountCents: number; label?: string };

export type SimInput = {
  startMonth: Month;
  debts: SimDebt[];
  incomeCents: number;
  billsCents: number;
  expensesCents: number;
  /** Monthly amount put toward debts from income (the target / slider value). */
  budgetCents: number;
  rule: PaidOffRule;
  extras?: ExtraPayment[];
  maxMonths?: number;
};

export type DebtMonth = {
  debtId: number;
  startBalanceCents: number;
  interestCents: number;
  /** Paid from the monthly budget (income). */
  paymentCents: number;
  /** Paid from one-off extra payments. */
  extraCents: number;
  endBalanceCents: number;
};

export type SimMonth = {
  month: Month;
  debts: DebtMonth[];
  debtPaymentsCents: number;
  extraAppliedCents: number;
  extraUnusedCents: number;
  extraLabels: { label?: string; amountCents: number }[];
  freeMoneyCents: number;
  totalBalanceCents: number;
};

export type SimResult = {
  months: SimMonth[];
  /** Month in which the last debt reached 0; null if never (or no debts). */
  debtFreeMonth: Month | null;
  monthsToDebtFree: number | null;
  totalInterestCents: number;
  totalPaidCents: number;
  payoffMonth: Record<number, Month | null>;
  /** True when the 600-month cap was hit with debt remaining. */
  notPaidOff: boolean;
  /** Debts whose payments do not cover their interest (only set when notPaidOff). */
  nonCoveringDebtIds: number[];
};
