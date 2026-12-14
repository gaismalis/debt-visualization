import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import type { DB } from "@/db/connect";
import { balanceCorrection, debt as debtTable, payment } from "@/db/schema";
import { getSettings, listCategories, listDebts, listIncome } from "@/lib/budget/service";
import { summarize } from "@/lib/budget/rules";
import { type FieldErrors, fieldErrors } from "@/lib/budget/validation";
import { type ChartMonth, chartMonthsFromSim } from "@/lib/chart/series";
import { formatCents, parseCents } from "@/lib/money";
import { addMonths, compareMonths, currentMonth, isMonth, type Month } from "@/lib/month";
import { simulate } from "@/lib/sim/simulate";
import type { SimResult } from "@/lib/sim/types";
import { type ActualResult, computeActual, lastActualMonth } from "./actual";

export type PaymentRow = typeof payment.$inferSelect;
export type CorrectionRow = typeof balanceCorrection.$inferSelect;
type Raw = Record<string, string>;
export type Result = { ok: true } | { ok: false; errors: FieldErrors };

export function listPayments(db: DB) {
  return db
    .select()
    .from(payment)
    .orderBy(desc(payment.month), desc(payment.createdAt), desc(payment.id))
    .all();
}
export function listCorrections(db: DB) {
  return db.select().from(balanceCorrection).all();
}

// ---------- state ----------

export type ProgressState = ReturnType<typeof loadProgress>;

export function loadProgress(db: DB, now = new Date()) {
  const settings = getSettings(db, now);
  const debts = listDebts(db);
  const income = listIncome(db);
  const categories = listCategories(db);
  const payments = listPayments(db);
  const corrections = listCorrections(db);
  const thisMonth = currentMonth(now);
  const budget = summarize({ income, categories, targetCents: settings.targetCents });
  const ctx = {
    incomeCents: budget.incomeCents,
    billsCents: budget.billsCents,
    expensesCents: budget.expensesCents,
  };

  const lastActual = lastActualMonth(payments, corrections);
  const actualThrough =
    lastActual && compareMonths(lastActual, settings.planStartMonth) >= 0 ? lastActual : null;
  const actual: ActualResult = computeActual({
    planStartMonth: settings.planStartMonth,
    throughMonth: actualThrough ?? addMonths(settings.planStartMonth, -1),
    currentMonth: thisMonth,
    debts,
    payments,
    corrections,
  });
  const realBalances = actual.balances;

  const simDebts = (balances: Record<number, number>) =>
    debts.map((d) => ({
      id: d.id,
      name: d.name,
      balanceCents: balances[d.id] ?? d.startBalanceCents,
      rateBp: d.rateBp,
      minPaymentCents: d.minPaymentCents,
      priority: d.priority,
    }));

  const originalPlan: SimResult = simulate({
    startMonth: settings.planStartMonth,
    debts: simDebts(Object.fromEntries(debts.map((d) => [d.id, d.startBalanceCents]))),
    ...ctx,
    budgetCents: settings.targetCents,
    rule: settings.paidOffRule,
  });

  const projectionStart = actualThrough ? addMonths(actualThrough, 1) : settings.planStartMonth;
  const projectionInput = {
    startMonth: projectionStart,
    debts: simDebts(realBalances),
    ...ctx,
    budgetCents: settings.targetCents,
    rule: settings.paidOffRule,
  };
  const projection = simulate(projectionInput);

  // Chart: actual months, then the projection.
  const extrasByMonth = new Map<Month, { label?: string; amountCents: number }[]>();
  for (const p of payments) {
    if (p.kind !== "extra") continue;
    const list = extrasByMonth.get(p.month) ?? [];
    list.push({ label: p.note ?? undefined, amountCents: p.amountCents });
    extrasByMonth.set(p.month, list);
  }
  const actualChart: ChartMonth[] = actual.months.map((m) => {
    const regular = m.debts.reduce((s, d) => s + d.regularCents, 0);
    return {
      month: m.month,
      kind: "actual",
      billsCents: ctx.billsCents,
      expensesCents: ctx.expensesCents,
      freeMoneyCents: ctx.incomeCents - ctx.billsCents - ctx.expensesCents - regular,
      debtPayments: Object.fromEntries(m.debts.map((d) => [d.debtId, d.regularCents])),
      debtBalances: Object.fromEntries(m.debts.map((d) => [d.debtId, d.endBalanceCents])),
      extras: extrasByMonth.get(m.month) ?? [],
    };
  });
  const chartMonths = [...actualChart, ...chartMonthsFromSim(projection, ctx, "projected")];

  // This-month status.
  const loggedThisMonth = payments
    .filter((p) => p.month === thisMonth && p.kind === "regular")
    .reduce((s, p) => s + p.amountCents, 0);
  const totalRealDebt = Object.values(realBalances).reduce((s, v) => s + v, 0);
  let planComparison: { month: Month; plannedCents: number; aheadCents: number } | null = null;
  if (actualThrough) {
    const i = originalPlan.months.findIndex((m) => m.month === actualThrough);
    const plannedCents = i >= 0 ? originalPlan.months[i].totalBalanceCents : 0;
    planComparison = {
      month: actualThrough,
      plannedCents,
      aheadCents: plannedCents - totalRealDebt,
    };
  }

  const unpaidMinimumsCents = debts
    .filter((d) => (realBalances[d.id] ?? d.startBalanceCents) > 0)
    .reduce((s, d) => s + d.minPaymentCents, 0);

  return {
    settings,
    debts,
    budget,
    payments,
    corrections,
    thisMonth,
    actualThrough,
    actual,
    realBalances,
    originalPlan,
    projection,
    projectionInput,
    chartMonths,
    status: {
      targetCents: settings.targetCents,
      loggedThisMonthCents: loggedThisMonth,
      remainingToTargetCents: Math.max(0, settings.targetCents - loggedThisMonth),
      totalRealDebtCents: totalRealDebt,
      planComparison,
    },
    unpaidMinimumsCents,
  };
}

// ---------- payments ----------

const paymentSchema = z.object({
  debtId: z.coerce.number().int().positive({ message: "Choose a debt." }),
  month: z.string().refine(isMonth, "Choose a month."),
  amountCents: z.string().transform((v, ctx) => {
    const c = parseCents(v);
    if (c === null || c <= 0) {
      ctx.addIssue({
        code: "custom",
        message: "Enter an amount greater than 0 with at most 2 decimals.",
      });
      return z.NEVER;
    }
    return c;
  }),
  kind: z.enum(["regular", "extra"], { message: "Choose Regular or Extra." }),
  note: z
    .string()
    .trim()
    .max(200, "Note must be at most 200 characters.")
    .transform((v) => (v === "" ? null : v)),
});

/** Real balance of a debt at the end of `month`, ignoring one payment (when editing it). */
function balanceForMonth(
  db: DB,
  debtId: number,
  month: Month,
  excludePaymentId?: number,
  now = new Date(),
) {
  const settings = getSettings(db, now);
  const d = db.select().from(debtTable).where(eq(debtTable.id, debtId)).get();
  if (!d) return null;
  const payments = listPayments(db).filter((p) => p.debtId === debtId && p.id !== excludePaymentId);
  const r = computeActual({
    planStartMonth: settings.planStartMonth,
    throughMonth: month,
    currentMonth: currentMonth(now),
    debts: [d],
    payments,
    corrections: listCorrections(db).filter((c) => c.debtId === debtId),
  });
  return r.balances[debtId];
}

export function savePayment(db: DB, raw: Raw, id?: number, now = new Date()): Result {
  const parsed = paymentSchema.safeParse({ note: "", ...raw });
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const p = parsed.data;
  const settings = getSettings(db, now);
  if (compareMonths(p.month, currentMonth(now)) > 0) {
    return { ok: false, errors: { month: "You can't log a payment for a future month." } };
  }
  if (compareMonths(p.month, settings.planStartMonth) < 0) {
    return { ok: false, errors: { month: "The month must be on or after the plan start." } };
  }
  const max = balanceForMonth(db, p.debtId, p.month, id, now);
  if (max === null) return { ok: false, errors: { debtId: "Choose a debt." } };
  if (p.amountCents > max) {
    return {
      ok: false,
      errors: { amountCents: `That is more than the balance. The maximum is ${formatCents(max)}.` },
    };
  }
  if (id) db.update(payment).set(p).where(eq(payment.id, id)).run();
  else db.insert(payment).values(p).run();
  return { ok: true };
}

export function deletePayment(db: DB, id: number) {
  db.delete(payment).where(eq(payment.id, id)).run();
}

// ---------- corrections ----------

const correctionSchema = z.object({
  debtId: z.coerce.number().int().positive({ message: "Choose a debt." }),
  month: z.string().refine(isMonth, "Choose a month."),
  balanceCents: z.string().transform((v, ctx) => {
    const c = parseCents(v);
    if (c === null || c < 0) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a balance of 0 or more with at most 2 decimals.",
      });
      return z.NEVER;
    }
    return c;
  }),
});

export function saveCorrection(db: DB, raw: Raw, now = new Date()): Result {
  const parsed = correctionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const c = parsed.data;
  const settings = getSettings(db, now);
  if (
    compareMonths(c.month, currentMonth(now)) > 0 ||
    compareMonths(c.month, settings.planStartMonth) < 0
  ) {
    return {
      ok: false,
      errors: { month: "Choose a month between the plan start and this month." },
    };
  }
  db.insert(balanceCorrection)
    .values(c)
    .onConflictDoUpdate({
      target: [balanceCorrection.debtId, balanceCorrection.month],
      set: { balanceCents: c.balanceCents },
    })
    .run();
  return { ok: true };
}

export function deleteCorrection(db: DB, debtId: number, month: Month) {
  db.delete(balanceCorrection)
    .where(and(eq(balanceCorrection.debtId, debtId), eq(balanceCorrection.month, month)))
    .run();
}
