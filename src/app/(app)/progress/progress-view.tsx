"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { BudgetFlowChart } from "@/components/chart/budget-flow-chart";
import { ConfirmButton } from "@/components/confirm-button";
import { type FieldDef, ItemRow } from "@/components/item-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DebtRow } from "@/lib/budget/service";
import type { ChartMonth } from "@/lib/chart/series";
import { centsToInput, formatCents, formatRate } from "@/lib/money";
import { formatMonth, type Month } from "@/lib/month";
import type { CorrectionRow, PaymentRow } from "@/lib/progress/service";
import { cn } from "@/lib/utils";
import {
  deleteCorrectionAction,
  deletePaymentAction,
  saveCorrectionAction,
  savePaymentAction,
} from "./actions";

type Status = {
  targetCents: number;
  loggedThisMonthCents: number;
  remainingToTargetCents: number;
  totalRealDebtCents: number;
  planComparison: { month: Month; plannedCents: number; aheadCents: number } | null;
};

type Projection = {
  debtFreeMonth: Month | null;
  monthsToDebtFree: number | null;
  totalInterestCents: number;
  notPaidOff: boolean;
  nonCoveringDebtIds: number[];
  payoffMonth: Record<number, Month | null>;
};

export type ProgressViewProps = {
  thisMonth: Month;
  planStartMonth: Month;
  debts: DebtRow[];
  payments: Omit<PaymentRow, "createdAt">[];
  corrections: CorrectionRow[];
  realBalances: Record<number, number>;
  paidOffMonth: Record<number, Month | null>;
  missedMonths: Record<number, Month[]>;
  status: Status;
  projection: Projection;
  chartMonths: ChartMonth[];
  hasBudget: boolean;
};

export function ProgressView(props: ProgressViewProps) {
  if (props.debts.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="text-2xl font-semibold">Progress</h1>
        <p className="text-muted-foreground">Add your income, expenses and debts first.</p>
        <Button asChild>
          <Link href="/setup">Go to Setup</Link>
        </Button>
      </div>
    );
  }

  const debtOptions = props.debts.map((d) => ({ value: String(d.id), label: d.name }));
  const paymentFields: FieldDef[] = [
    { name: "debtId", label: "Debt", kind: "select", options: debtOptions, className: "w-40" },
    { name: "month", label: "Month", kind: "month", className: "w-40" },
    { name: "amountCents", label: "Amount", kind: "amount", suffix: "€", className: "w-32" },
    {
      name: "kind",
      label: "Type",
      kind: "select",
      className: "w-28",
      options: [
        { value: "regular", label: "Regular" },
        { value: "extra", label: "Extra" },
      ],
    },
    { name: "note", label: "Note", className: "w-48" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <Headline {...props} />
      <StatusCards status={props.status} thisMonth={props.thisMonth} />
      {!props.hasBudget && (
        <p className="text-sm text-muted-foreground">
          Tip: add your income and categories in{" "}
          <Link className="underline" href="/setup">
            Setup
          </Link>{" "}
          to see the full budget picture.
        </p>
      )}

      <section aria-labelledby="chart-heading" className="rounded-xl border p-4">
        <h2 id="chart-heading" className="mb-3 text-lg font-semibold">
          Where your money goes
        </h2>
        <BudgetFlowChart
          title="Budget flow: actual and projected"
          months={props.chartMonths}
          debts={props.debts}
        />
      </section>

      <section aria-label="Log a payment" className="rounded-xl border p-4">
        <h2 className="text-lg font-semibold">Log a payment</h2>
        <p className="mb-1 text-sm text-muted-foreground">
          Regular = your monthly payment. Extra = a one-off lump sum (for example &ldquo;Sold
          car&rdquo;).
        </p>
        <ItemRow
          mode="add"
          addLabel="Log payment"
          fields={paymentFields}
          initial={{
            debtId: String(props.debts[0].id),
            month: props.thisMonth,
            amountCents: "",
            kind: "regular",
            note: "",
          }}
          onSave={(v) => savePaymentAction(v)}
        />
      </section>

      <DebtsStatus {...props} />
      <PaymentHistory {...props} fields={paymentFields} />
    </div>
  );
}

function Headline(props: ProgressViewProps) {
  const p = props.projection;
  const names = (ids: number[]) =>
    props.debts
      .filter((d) => ids.includes(d.id))
      .map((d) => d.name)
      .join(", ");
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold">Progress</h1>
      {p.notPaidOff ? (
        <p role="alert" className="text-destructive">
          At the current target your debts will not be paid off. {names(p.nonCoveringDebtIds)}:
          payments don&apos;t cover the interest. Increase the monthly target in Setup.
        </p>
      ) : p.debtFreeMonth ? (
        <p className="text-lg">
          Projected debt-free:{" "}
          <strong data-testid="debt-free-month">{formatMonth(p.debtFreeMonth)}</strong>{" "}
          <span className="text-muted-foreground">
            · {p.monthsToDebtFree} more month{p.monthsToDebtFree === 1 ? "" : "s"} ·{" "}
            {formatCents(p.totalInterestCents)} interest to go
          </span>
        </p>
      ) : (
        <p className="text-lg">All debts are paid off. 🎉</p>
      )}
    </div>
  );
}

function StatusCards({ status, thisMonth }: { status: Status; thisMonth: Month }) {
  const cmp = status.planComparison;
  const cards: {
    label: string;
    value: string;
    testId: string;
    hint?: string;
    tone?: "good" | "bad";
  }[] = [
    {
      label: `Target (${formatMonth(thisMonth)})`,
      value: formatCents(status.targetCents),
      testId: "status-target",
    },
    {
      label: "Logged this month",
      value: formatCents(status.loggedThisMonthCents),
      testId: "status-logged",
      hint: "Regular payments",
    },
    {
      label: "Still to pay",
      value: formatCents(status.remainingToTargetCents),
      testId: "status-remaining",
    },
    {
      label: "Total debt left",
      value: formatCents(status.totalRealDebtCents),
      testId: "status-total",
    },
  ];
  return (
    <section aria-label="This month" className="grid grid-cols-2 gap-3 md:grid-cols-5">
      {cards.map((c) => (
        <div key={c.label} className="rounded-xl border p-3">
          <div className="text-xs text-muted-foreground">{c.label}</div>
          <div className="text-xl font-semibold" data-testid={c.testId}>
            {c.value}
          </div>
          {c.hint && <div className="text-xs text-muted-foreground">{c.hint}</div>}
        </div>
      ))}
      <div className="rounded-xl border p-3">
        <div className="text-xs text-muted-foreground">Versus original plan</div>
        {cmp ? (
          <>
            <div
              data-testid="status-plan"
              className={cn(
                "text-xl font-semibold",
                cmp.aheadCents > 0 && "text-green-700 dark:text-green-400",
                cmp.aheadCents < 0 && "text-destructive",
              )}
            >
              {cmp.aheadCents === 0
                ? "On plan"
                : `${cmp.aheadCents > 0 ? "▲" : "▼"} ${formatCents(Math.abs(cmp.aheadCents))} ${cmp.aheadCents > 0 ? "ahead" : "behind"}`}
            </div>
            <div className="text-xs text-muted-foreground">as of {formatMonth(cmp.month)}</div>
          </>
        ) : (
          <div className="text-sm text-muted-foreground">Log a payment to compare.</div>
        )}
      </div>
    </section>
  );
}

function DebtsStatus(props: ProgressViewProps) {
  return (
    <section aria-label="Debts" className="rounded-xl border p-4">
      <h2 className="text-lg font-semibold">Debts</h2>
      <p className="mb-2 text-sm text-muted-foreground">
        Balances are calculated from your payments and interest. If your bank shows a different
        number, correct it.
      </p>
      <ul className="divide-y">
        {props.debts.map((d) => {
          const balance = props.realBalances[d.id] ?? d.startBalanceCents;
          const paidOff = props.paidOffMonth[d.id];
          const missed = props.missedMonths[d.id] ?? [];
          const corrections = props.corrections.filter((c) => c.debtId === d.id);
          return (
            <li key={d.id} className="flex flex-col gap-2 py-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-medium">{d.name}</span>
                <span className="text-sm text-muted-foreground">{formatRate(d.rateBp)}</span>
                <span
                  className="ml-auto text-lg font-semibold tabular-nums"
                  data-testid={`balance-${d.id}`}
                >
                  {formatCents(balance)}
                </span>
                {paidOff ? (
                  <Badge>Paid off {formatMonth(paidOff)}</Badge>
                ) : (
                  props.projection.payoffMonth[d.id] && (
                    <Badge variant="outline">
                      Payoff {formatMonth(props.projection.payoffMonth[d.id]!)}
                    </Badge>
                  )
                )}
              </div>
              {missed.length > 0 && (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  ⚠ No payment logged for {missed.map(formatMonth).join(", ")}.
                </p>
              )}
              {corrections.length > 0 && (
                <ul className="text-xs text-muted-foreground">
                  {corrections.map((c) => (
                    <li key={c.month} className="flex items-center gap-2">
                      Corrected {formatMonth(c.month)} to {formatCents(c.balanceCents)}
                      <ConfirmButton
                        label={<Trash2 />}
                        ariaLabel={`Remove correction for ${d.name} ${formatMonth(c.month)}`}
                        title="Remove this correction?"
                        description="The calculated balance will be used again."
                        confirmLabel="Remove"
                        onConfirm={() => deleteCorrectionAction(d.id, c.month)}
                      />
                    </li>
                  ))}
                </ul>
              )}
              <details>
                <summary className="cursor-pointer text-xs text-muted-foreground">
                  Correct balance
                </summary>
                <ItemRow
                  mode="add"
                  addLabel="Save balance"
                  fields={[
                    { name: "month", label: "Month", kind: "month", className: "w-40" },
                    { name: "balanceCents", label: "Actual balance", kind: "amount", suffix: "€" },
                  ]}
                  initial={{ month: props.thisMonth, balanceCents: centsToInput(balance) }}
                  onSave={(v) => saveCorrectionAction({ ...v, debtId: String(d.id) })}
                />
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function PaymentHistory(props: ProgressViewProps & { fields: FieldDef[] }) {
  const [filter, setFilter] = useState<string>("all");
  const shown = props.payments.filter((p) => filter === "all" || String(p.debtId) === filter);
  const nameOf = (id: number) => props.debts.find((d) => d.id === id)?.name ?? "";
  return (
    <section aria-label="Payment history" className="rounded-xl border p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Payment history</h2>
        <label className="flex items-center gap-2 text-sm">
          Show
          <select
            aria-label="Filter by debt"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="h-8 rounded-md border bg-background px-2 text-sm"
          >
            <option value="all">All debts</option>
            {props.debts.map((d) => (
              <option key={d.id} value={String(d.id)}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {shown.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">No payments logged yet.</p>
      ) : (
        <ul className="divide-y" aria-label="Payments">
          {shown.map((p) => (
            <li key={p.id} data-testid="payment-row">
              <ItemRow
                key={`${p.id}-${p.amountCents}-${p.month}-${p.kind}-${p.note}`}
                mode="edit"
                fields={props.fields}
                initial={{
                  debtId: String(p.debtId),
                  month: p.month,
                  amountCents: centsToInput(p.amountCents),
                  kind: p.kind,
                  note: p.note ?? "",
                }}
                onSave={(v) => savePaymentAction(v, p.id)}
                trailing={
                  <ConfirmButton
                    label={<Trash2 />}
                    ariaLabel={`Delete payment ${formatCents(p.amountCents)} to ${nameOf(p.debtId)} (${formatMonth(p.month)})`}
                    title="Delete this payment?"
                    description={`${formatCents(p.amountCents)} to ${nameOf(p.debtId)} in ${formatMonth(p.month)}. Balances will be recalculated.`}
                    onConfirm={() => deletePaymentAction(p.id)}
                  />
                }
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
