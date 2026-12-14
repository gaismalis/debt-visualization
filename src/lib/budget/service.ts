import { asc, eq } from "drizzle-orm";
import type { DB } from "@/db/connect";
import { category, debt, incomeSource, settings } from "@/db/schema";
import { formatCents } from "@/lib/money";
import { currentMonth } from "@/lib/month";
import { lowMinimumWarning } from "./rules";
import {
  type FieldErrors,
  categorySchema,
  debtSchema,
  fieldErrors,
  incomeSchema,
  settingsSchema,
} from "./validation";

export type Result = { ok: true; warning?: string } | { ok: false; errors: FieldErrors };

type Raw = Record<string, string>;

export type Settings = typeof settings.$inferSelect;
export type IncomeRow = typeof incomeSource.$inferSelect;
export type CategoryRow = typeof category.$inferSelect;
export type DebtRow = typeof debt.$inferSelect;

export function getSettings(db: DB, now = new Date()): Settings {
  const row = db.select().from(settings).where(eq(settings.id, 1)).get();
  if (row) return row;
  const fresh = {
    id: 1,
    planStartMonth: currentMonth(now),
    targetCents: 0,
    paidOffRule: "rollover" as const,
    currency: "EUR",
  };
  db.insert(settings).values(fresh).run();
  return fresh;
}

export function listIncome(db: DB) {
  return db
    .select()
    .from(incomeSource)
    .orderBy(asc(incomeSource.sortOrder), asc(incomeSource.id))
    .all();
}
export function listCategories(db: DB) {
  return db.select().from(category).orderBy(asc(category.sortOrder), asc(category.id)).all();
}
export function listDebts(db: DB) {
  return db.select().from(debt).orderBy(asc(debt.priority), asc(debt.id)).all();
}

// ---------- income ----------
export function saveIncome(db: DB, raw: Raw, id?: number): Result {
  const parsed = incomeSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  if (id) {
    db.update(incomeSource).set(parsed.data).where(eq(incomeSource.id, id)).run();
  } else {
    const sortOrder = listIncome(db).length;
    db.insert(incomeSource)
      .values({ ...parsed.data, sortOrder })
      .run();
  }
  return { ok: true };
}
export function deleteIncome(db: DB, id: number) {
  db.delete(incomeSource).where(eq(incomeSource.id, id)).run();
}

// ---------- categories ----------
export function saveCategory(db: DB, raw: Raw, id?: number): Result {
  const parsed = categorySchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  if (id) {
    db.update(category).set(parsed.data).where(eq(category.id, id)).run();
  } else {
    const sortOrder = listCategories(db).length;
    db.insert(category)
      .values({ ...parsed.data, sortOrder })
      .run();
  }
  return { ok: true };
}
export function deleteCategory(db: DB, id: number) {
  db.delete(category).where(eq(category.id, id)).run();
}
/** Persists a new order (array of ids, first = top). */
export function reorderCategories(db: DB, ids: number[]) {
  db.transaction((tx) => {
    ids.forEach((id, i) =>
      tx.update(category).set({ sortOrder: i }).where(eq(category.id, id)).run(),
    );
  });
}

// ---------- debts ----------
export function saveDebt(db: DB, raw: Raw, id?: number): Result {
  const parsed = debtSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  if (id) {
    db.update(debt).set(parsed.data).where(eq(debt.id, id)).run();
  } else {
    const priority = listDebts(db).length + 1;
    db.insert(debt)
      .values({ ...parsed.data, priority })
      .run();
  }
  return { ok: true, warning: lowMinimumWarning(parsed.data) };
}
export function deleteDebt(db: DB, id: number) {
  db.transaction((tx) => {
    tx.delete(debt).where(eq(debt.id, id)).run();
    tx.select()
      .from(debt)
      .orderBy(asc(debt.priority), asc(debt.id))
      .all()
      .forEach((d, i) =>
        tx
          .update(debt)
          .set({ priority: i + 1 })
          .where(eq(debt.id, d.id))
          .run(),
      );
  });
}
export function reorderDebts(db: DB, ids: number[]) {
  db.transaction((tx) => {
    ids.forEach((id, i) =>
      tx
        .update(debt)
        .set({ priority: i + 1 })
        .where(eq(debt.id, id))
        .run(),
    );
  });
}

// ---------- settings ----------
/**
 * unpaidMinimumsCents: sum of minimum payments of debts that still have a balance.
 * The caller computes it (it depends on logged payments).
 */
export function saveSettings(db: DB, raw: Raw, unpaidMinimumsCents: number): Result {
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  if (parsed.data.targetCents < unpaidMinimumsCents) {
    return {
      ok: false,
      errors: {
        targetCents: `The minimum allowed is ${formatCents(unpaidMinimumsCents)} (sum of minimum payments).`,
      },
    };
  }
  getSettings(db);
  db.update(settings).set(parsed.data).where(eq(settings.id, 1)).run();
  return { ok: true };
}

export { lowMinimumWarning, summarize, type BudgetSummary } from "./rules";
