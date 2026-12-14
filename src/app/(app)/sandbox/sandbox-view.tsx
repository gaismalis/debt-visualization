"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BudgetFlowChart } from "@/components/chart/budget-flow-chart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { type ChartDebt, chartMonthsFromSim } from "@/lib/chart/series";
import { centsToInput, formatCents, parseCents } from "@/lib/money";
import { addMonths, formatMonth, type Month } from "@/lib/month";
import {
  STORAGE_KEY,
  type SandboxInputs,
  compare,
  defaultInputs,
  describeComparison,
  loadInputs,
  runSandbox,
  sliderRange,
  validateExtra,
} from "@/lib/sandbox/sandbox";
import type { SimInput, SimResult } from "@/lib/sim/types";
import { cn } from "@/lib/utils";

type RealSummary = Pick<SimResult, "debtFreeMonth" | "monthsToDebtFree" | "totalInterestCents">;

export function SandboxView(props: { base: SimInput; debts: ChartDebt[]; real: RealSummary }) {
  const { base } = props;
  const defaults = useMemo(() => defaultInputs(base), [base]);
  const [inputs, setInputs] = useState<SandboxInputs>(() =>
    loadInputs(typeof window === "undefined" ? undefined : window.localStorage, defaults),
  );

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(inputs));
  }, [inputs]);

  const range = sliderRange(base);
  const result = useMemo(() => runSandbox(base, inputs), [base, inputs]);
  const chartMonths = useMemo(
    () => chartMonthsFromSim(result, base, "projected").slice(0, 240),
    [result, base],
  );
  const comparison = describeComparison(compare(props.real, result));

  if (base.debts.filter((d) => d.balanceCents > 0).length === 0) {
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="text-2xl font-semibold">Sandbox</h1>
        <p className="text-muted-foreground">No unpaid debts to play with.</p>
        <Button asChild>
          <Link href="/setup">Go to Setup</Link>
        </Button>
      </div>
    );
  }

  const reset = () => {
    window.localStorage.removeItem(STORAGE_KEY);
    setInputs(defaults);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Sandbox</h1>
          <p className="text-sm text-muted-foreground">
            Try other payments and one-off lump sums. Nothing here changes your saved plan. Starts
            from your real balances ({formatMonth(base.startMonth)}).
          </p>
        </div>
        <Button variant="outline" onClick={reset}>
          Reset
        </Button>
      </div>

      <section
        aria-label="Scenario"
        className="grid gap-6 rounded-xl border p-4 lg:grid-cols-[1fr_1fr]"
      >
        <PaymentControl
          value={inputs.budgetCents}
          range={range}
          saved={base.budgetCents}
          onChange={(budgetCents) => setInputs((s) => ({ ...s, budgetCents }))}
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">When a debt is paid off, its money…</legend>
          {(
            [
              ["rollover", "Rolls into the next debt"],
              ["release", "Is released as free money"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="sandbox-rule"
                value={value}
                checked={inputs.rule === value}
                onChange={() => setInputs((s) => ({ ...s, rule: value }))}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <div className="lg:col-span-2">
          <ExtrasEditor
            startMonth={base.startMonth}
            extras={inputs.extras}
            onChange={(extras) => setInputs((s) => ({ ...s, extras }))}
          />
        </div>
      </section>

      <Results result={result} comparison={comparison} debts={props.debts} />

      <section aria-labelledby="sandbox-chart" className="rounded-xl border p-4">
        <h2 id="sandbox-chart" className="mb-3 text-lg font-semibold">
          Projected budget flow
        </h2>
        <BudgetFlowChart title="Sandbox budget flow" months={chartMonths} debts={props.debts} />
      </section>
    </div>
  );
}

function PaymentControl(props: {
  value: number;
  range: { min: number; max: number; step: number };
  saved: number;
  onChange: (cents: number) => void;
}) {
  const [text, setText] = useState(centsToInput(props.value));
  const [prev, setPrev] = useState(props.value);
  if (prev !== props.value) {
    setPrev(props.value);
    setText(centsToInput(props.value));
  }
  const clamp = (c: number) => Math.min(props.range.max, Math.max(props.range.min, c));
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="sandbox-payment" className="text-sm font-medium">
        Monthly debt payment
      </label>
      <div className="flex items-center gap-3">
        <Slider
          min={props.range.min}
          max={props.range.max}
          step={props.range.step}
          value={[props.value]}
          thumbLabel="Monthly debt payment"
          onValueChange={([v]) => props.onChange(v)}
          className="flex-1"
        />
        <div className="relative w-32">
          <Input
            id="sandbox-payment"
            inputMode="decimal"
            className="pr-7 text-right tabular-nums"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              const c = parseCents(e.target.value);
              if (c !== null && c >= props.range.min && c <= props.range.max) props.onChange(c);
            }}
            onBlur={() => {
              const c = parseCents(text);
              props.onChange(clamp(c ?? props.value));
              setText(centsToInput(clamp(c ?? props.value)));
            }}
          />
          <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-muted-foreground">
            €
          </span>
        </div>
      </div>
      <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
        <span data-testid="slider-min">{formatCents(props.range.min)}</span>
        <span>Saved target: {formatCents(props.saved)}</span>
        <span data-testid="slider-max">{formatCents(props.range.max)}</span>
      </div>
    </div>
  );
}

function ExtrasEditor(props: {
  startMonth: Month;
  extras: SandboxInputs["extras"];
  onChange: (extras: SandboxInputs["extras"]) => void;
}) {
  const [month, setMonth] = useState(addMonths(props.startMonth, 3));
  const [amount, setAmount] = useState("");
  const [label, setLabel] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  function add(e: React.FormEvent) {
    e.preventDefault();
    const amountCents = parseCents(amount);
    const errs = validateExtra(
      { month, amount: amountCents, label: label.trim() },
      props.startMonth,
    );
    setErrors(errs);
    if (Object.keys(errs).length > 0 || amountCents === null) return;
    props.onChange(
      [
        ...props.extras,
        { id: crypto.randomUUID(), month, amountCents, label: label.trim() || undefined },
      ].sort((a, b) => a.month.localeCompare(b.month)),
    );
    setAmount("");
    setLabel("");
  }

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">One-off extra payments</h3>
      {props.extras.length > 0 && (
        <ul className="divide-y rounded-md border text-sm" aria-label="Extra payments">
          {props.extras.map((x) => (
            <li key={x.id} className="flex items-center gap-3 px-3 py-1.5">
              <span className="w-24">{formatMonth(x.month)}</span>
              <span className="w-28 text-right tabular-nums">{formatCents(x.amountCents)}</span>
              <span className="flex-1 text-muted-foreground">{x.label}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${x.label ?? "extra payment"} ${formatMonth(x.month)}`}
                onClick={() => props.onChange(props.extras.filter((e) => e.id !== x.id))}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={add}
        className="flex flex-wrap items-end gap-2"
        aria-label="Add extra payment"
      >
        <Field id="extra-month" label="Month" error={errors.month}>
          <Input
            id="extra-month"
            type="month"
            className="w-40"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </Field>
        <Field id="extra-amount" label="Amount" error={errors.amountCents}>
          <Input
            id="extra-amount"
            inputMode="decimal"
            className="w-32 text-right"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field id="extra-label" label="Label (optional)" error={errors.label}>
          <Input
            id="extra-label"
            className="w-48"
            placeholder="Sold car"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </Field>
        <Button type="submit" size="sm">
          Add extra payment
        </Button>
      </form>
    </div>
  );
}

function Field(props: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={props.id} className="text-xs text-muted-foreground">
        {props.label}
      </label>
      {props.children}
      {props.error && <span className="text-xs text-destructive">{props.error}</span>}
    </div>
  );
}

function Results(props: {
  result: SimResult;
  comparison: { months: string; interest: string };
  debts: ChartDebt[];
}) {
  const r = props.result;
  const sorted = [...props.debts].sort((a, b) => a.priority - b.priority);
  return (
    <section aria-label="Results" className="grid gap-3 md:grid-cols-4">
      <Stat
        label="Debt-free"
        testId="sandbox-debt-free"
        value={r.debtFreeMonth ? formatMonth(r.debtFreeMonth) : "Never"}
        bad={r.notPaidOff}
      />
      <Stat
        label="Months to debt-free"
        testId="sandbox-months"
        value={r.monthsToDebtFree === null ? "—" : String(r.monthsToDebtFree)}
      />
      <Stat
        label="Total interest"
        testId="sandbox-interest"
        value={formatCents(r.totalInterestCents)}
      />
      <div className="rounded-xl border p-3">
        <div className="text-xs text-muted-foreground">Versus real projection</div>
        <div data-testid="sandbox-compare-months" className="font-semibold">
          {props.comparison.months}
        </div>
        <div data-testid="sandbox-compare-interest" className="text-sm">
          {props.comparison.interest}
        </div>
      </div>
      {r.notPaidOff && (
        <p role="alert" className="text-sm text-destructive md:col-span-4">
          With this payment the debts are not paid off within 50 years. Increase the monthly
          payment.
        </p>
      )}
      <div className="rounded-xl border p-3 md:col-span-4">
        <div className="mb-1 text-xs text-muted-foreground">Payoff month per debt</div>
        <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {sorted.map((d) => (
            <li key={d.id}>
              {d.name}:{" "}
              <strong>
                {r.payoffMonth[d.id]
                  ? formatMonth(r.payoffMonth[d.id]!)
                  : r.notPaidOff
                    ? "never"
                    : "already paid"}
              </strong>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Stat(props: { label: string; value: string; testId: string; bad?: boolean }) {
  return (
    <div className="rounded-xl border p-3">
      <div className="text-xs text-muted-foreground">{props.label}</div>
      <div
        data-testid={props.testId}
        className={cn("text-xl font-semibold", props.bad && "text-destructive")}
      >
        {props.value}
      </div>
    </div>
  );
}
