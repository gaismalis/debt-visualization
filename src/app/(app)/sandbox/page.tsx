import { getDb } from "@/db";
import { requireSession } from "@/lib/auth/server";
import { loadProgress } from "@/lib/progress/service";
import { SandboxLoader } from "./sandbox-loader";

export default async function SandboxPage() {
  await requireSession();
  const s = loadProgress(getDb());
  return (
    <SandboxLoader
      base={s.projectionInput}
      debts={s.debts.map((d) => ({ id: d.id, name: d.name, priority: d.priority }))}
      real={{
        debtFreeMonth: s.projection.debtFreeMonth,
        monthsToDebtFree: s.projection.monthsToDebtFree,
        totalInterestCents: s.projection.totalInterestCents,
      }}
    />
  );
}
