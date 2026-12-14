"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireSession } from "@/lib/auth/server";
import * as budget from "@/lib/budget/service";
import { getUnpaidMinimumsCents } from "@/lib/progress/unpaid";

export type ActionResult = budget.Result;

function raw(values: Record<string, string>) {
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v ?? "")]));
}

async function run<T>(fn: () => T): Promise<T> {
  await requireSession();
  const result = fn();
  revalidatePath("/", "layout");
  return result;
}

export async function saveIncomeAction(values: Record<string, string>, id?: number) {
  return run(() => budget.saveIncome(getDb(), raw(values), id));
}
export async function deleteIncomeAction(id: number) {
  return run(() => budget.deleteIncome(getDb(), id));
}

export async function saveCategoryAction(values: Record<string, string>, id?: number) {
  return run(() => budget.saveCategory(getDb(), raw(values), id));
}
export async function deleteCategoryAction(id: number) {
  return run(() => budget.deleteCategory(getDb(), id));
}
export async function reorderCategoriesAction(ids: number[]) {
  return run(() => budget.reorderCategories(getDb(), ids));
}

export async function saveDebtAction(values: Record<string, string>, id?: number) {
  return run(() => budget.saveDebt(getDb(), raw(values), id));
}
export async function deleteDebtAction(id: number) {
  return run(() => budget.deleteDebt(getDb(), id));
}
export async function reorderDebtsAction(ids: number[]) {
  return run(() => budget.reorderDebts(getDb(), ids));
}

export async function saveSettingsAction(values: Record<string, string>) {
  return run(() => {
    const db = getDb();
    return budget.saveSettings(db, raw(values), getUnpaidMinimumsCents(db));
  });
}
