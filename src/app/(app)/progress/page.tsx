import { getDb } from "@/db";
import { requireSession } from "@/lib/auth/server";
import { loadProgress } from "@/lib/progress/service";
import { ProgressView } from "./progress-view";

export default async function ProgressPage() {
  await requireSession();
  const s = loadProgress(getDb());
  return (
    <ProgressView
      thisMonth={s.thisMonth}
      planStartMonth={s.settings.planStartMonth}
      debts={s.debts}
      payments={s.payments.map((p) => ({
        id: p.id,
        debtId: p.debtId,
        month: p.month,
        amountCents: p.amountCents,
        kind: p.kind,
        note: p.note,
      }))}
      corrections={s.corrections}
      realBalances={s.realBalances}
      paidOffMonth={s.actual.paidOffMonth}
      missedMonths={Object.fromEntries(
        s.debts.map((d) => [
          d.id,
          s.actual.months
            .filter((m) => m.debts.find((x) => x.debtId === d.id)?.missed)
            .map((m) => m.month),
        ]),
      )}
      status={s.status}
      projection={{
        debtFreeMonth: s.projection.debtFreeMonth,
        monthsToDebtFree: s.projection.monthsToDebtFree,
        totalInterestCents: s.projection.totalInterestCents,
        notPaidOff: s.projection.notPaidOff,
        nonCoveringDebtIds: s.projection.nonCoveringDebtIds,
        payoffMonth: s.projection.payoffMonth,
      }}
      chartMonths={s.chartMonths.slice(0, 240)}
      hasBudget={s.budget.incomeCents > 0}
    />
  );
}
