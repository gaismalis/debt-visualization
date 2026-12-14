"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireSession } from "@/lib/auth/server";
import * as progress from "@/lib/progress/service";

async function run<T>(fn: () => T): Promise<T> {
  await requireSession();
  const result = fn();
  revalidatePath("/", "layout");
  return result;
}

const raw = (v: Record<string, string>) =>
  Object.fromEntries(Object.entries(v).map(([k, x]) => [k, String(x ?? "")]));

export async function savePaymentAction(values: Record<string, string>, id?: number) {
  return run(() => progress.savePayment(getDb(), raw(values), id));
}
export async function deletePaymentAction(id: number) {
  return run(() => progress.deletePayment(getDb(), id));
}
export async function saveCorrectionAction(values: Record<string, string>) {
  return run(() => progress.saveCorrection(getDb(), raw(values)));
}
export async function deleteCorrectionAction(debtId: number, month: string) {
  return run(() => progress.deleteCorrection(getDb(), debtId, month));
}
