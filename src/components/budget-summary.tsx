import type { BudgetSummary } from "@/lib/budget/rules";
import { formatCents } from "@/lib/money";
import { cn } from "@/lib/utils";

export function BudgetSummaryCard({ summary }: { summary: BudgetSummary }) {
  const rows: [string, number][] = [
    ["Income", summary.incomeCents],
    ["Bills", -summary.billsCents],
    ["Expenses", -summary.expensesCents],
    ["Debt target", -summary.targetCents],
  ];
  return (
    <section aria-labelledby="summary-heading" className="rounded-xl border p-4">
      <h2 id="summary-heading" className="mb-3 text-sm font-medium text-muted-foreground">
        Monthly summary
      </h2>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-5">
        {rows.map(([label, cents]) => (
          <div key={label} className="flex flex-col">
            <dt className="text-muted-foreground">{label}</dt>
            <dd
              className="tabular-nums"
              data-testid={`summary-${label.toLowerCase().replace(" ", "-")}`}
            >
              {formatCents(Math.abs(cents))}
            </dd>
          </div>
        ))}
        <div className="flex flex-col">
          <dt className="font-medium">Free money</dt>
          <dd
            data-testid="summary-free-money"
            className={cn(
              "text-lg font-semibold tabular-nums",
              summary.overspent && "text-destructive",
            )}
          >
            {formatCents(summary.freeMoneyCents)}
          </dd>
        </div>
      </dl>
      {summary.overspent && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          Your budget exceeds your income by {formatCents(-summary.freeMoneyCents)}.
        </p>
      )}
    </section>
  );
}
