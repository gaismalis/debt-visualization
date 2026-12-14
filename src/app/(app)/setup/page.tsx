import { getDb } from "@/db";
import { requireSession } from "@/lib/auth/server";
import { getSettings, listCategories, listDebts, listIncome } from "@/lib/budget/service";
import { getUnpaidMinimumsCents } from "@/lib/progress/unpaid";
import { SetupView } from "./setup-view";

export default async function SetupPage() {
  await requireSession();
  const db = getDb();
  return (
    <SetupView
      settings={getSettings(db)}
      income={listIncome(db)}
      categories={listCategories(db)}
      debts={listDebts(db)}
      unpaidMinimumsCents={getUnpaidMinimumsCents(db)}
    />
  );
}
