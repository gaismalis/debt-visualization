"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  type ChartDebt,
  type ChartMonth,
  type ChartRow,
  bandsFor,
  niceTicks,
  stackRows,
} from "@/lib/chart/series";
import { formatCents } from "@/lib/money";
import { formatMonth } from "@/lib/month";
import { cn } from "@/lib/utils";

const OVERSPENT = { key: "overspent", label: "Overspent", colorVar: "var(--viz-overspent)" };

export type BudgetFlowChartProps = {
  months: ChartMonth[];
  debts: ChartDebt[];
  /** Accessible name for the chart. */
  title: string;
  /** Fixed size (tests); otherwise fills the container width. */
  width?: number;
  height?: number;
};

export function BudgetFlowChart(props: BudgetFlowChartProps) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const bands = bandsFor(props.debts);
  const rows = stackRows(props.months, props.debts);
  const hasOverspent = rows.some((r) => Number(r.overspent) < -0.005);
  const legend = [...bands].reverse().concat(hasOverspent ? [OVERSPENT] : []);

  return (
    <figure className="flex flex-col gap-3" aria-label={props.title}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ul
          className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[color:var(--viz-ink-2)]"
          aria-label="Legend"
        >
          {legend.map((b) => (
            <li key={b.key} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className="inline-block size-3 rounded-sm"
                style={{ background: b.colorVar }}
              />
              {b.label}
            </li>
          ))}
        </ul>
        <div role="group" aria-label="View" className="flex rounded-md border p-0.5 text-xs">
          {(["chart", "table"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={cn(
                "rounded px-2 py-1 capitalize",
                view === v ? "bg-muted font-medium" : "text-muted-foreground",
              )}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Nothing to show yet.</p>
      ) : view === "chart" ? (
        <ChartView {...props} rows={rows} bands={bands} hasOverspent={hasOverspent} />
      ) : (
        <TableView months={props.months} debts={props.debts} rows={rows} />
      )}
    </figure>
  );
}

function ChartView(
  props: BudgetFlowChartProps & {
    rows: ChartRow[];
    bands: ReturnType<typeof bandsFor>;
    hasOverspent: boolean;
  },
) {
  const { rows, bands } = props;
  const firstProjected = rows.findIndex((r) => r.kind === "projected");
  const hasActual = rows.some((r) => r.kind === "actual");
  const incomeTop = (r: ChartRow) => bands.reduce((s, b) => s + Number(r[b.key] ?? 0), 0);
  const tops = rows.map(incomeTop);
  // Ignore the tiny anchor value used for non-overspent months.
  const minOverspent = Math.min(
    0,
    ...rows.map((r) => (Number(r.overspent) < -0.005 ? Number(r.overspent) : 0)),
  );
  const ticks = niceTicks(minOverspent, Math.max(...tops));
  const todayLabel = firstProjected > 0 ? rows[firstProjected - 1].label : null;
  const extraMarkers = props.months
    .map((m, i) => ({ m, row: rows[i] }))
    .filter(({ m }) => m.extras.length > 0);

  const chart = (
    <AreaChart
      data={rows}
      stackOffset="sign"
      margin={{ top: 44, right: 16, bottom: 4, left: 8 }}
      accessibilityLayer
      width={props.width}
      height={props.height}
    >
      <defs>
        <pattern
          id="projected-hatch"
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="8" height="8" fill="var(--viz-surface)" fillOpacity="0.45" />
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="8"
            stroke="var(--viz-surface)"
            strokeWidth="3"
            strokeOpacity="0.6"
          />
        </pattern>
      </defs>
      <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
      <XAxis
        dataKey="label"
        tick={{ fill: "var(--viz-ink-2)", fontSize: 11 }}
        stroke="var(--viz-axis)"
        minTickGap={24}
      />
      <YAxis
        tick={{ fill: "var(--viz-ink-2)", fontSize: 11 }}
        stroke="var(--viz-axis)"
        ticks={ticks}
        domain={[ticks[0], ticks[ticks.length - 1]]}
        tickFormatter={(v: number) => `€${Math.round(v).toLocaleString("en-IE")}`}
        width={64}
      />
      {bands.map((b) => (
        <Area
          key={b.key}
          dataKey={b.key}
          name={b.label}
          stackId="budget"
          type="monotone"
          fill={b.colorVar}
          fillOpacity={1}
          stroke="var(--viz-surface)"
          strokeWidth={2}
          isAnimationActive={false}
        />
      ))}
      {props.hasOverspent && (
        <Area
          dataKey="overspent"
          name="Overspent"
          stackId="budget"
          type="monotone"
          fill="var(--viz-overspent)"
          fillOpacity={1}
          stroke="var(--viz-surface)"
          strokeWidth={2}
          isAnimationActive={false}
        />
      )}
      {props.hasOverspent && <ReferenceLine y={0} stroke="var(--viz-axis)" />}
      {firstProjected > 0 && hasActual && (
        <>
          <ReferenceArea
            x1={rows[firstProjected - 1].label}
            x2={rows[rows.length - 1].label}
            fill="url(#projected-hatch)"
            fillOpacity={1}
            ifOverflow="visible"
            label={{
              value: "Projected",
              position: "insideTopRight",
              fill: "var(--viz-ink-2)",
              fontSize: 11,
            }}
          />
          <ReferenceLine
            x={rows[firstProjected - 1].label}
            stroke="var(--viz-ink)"
            strokeDasharray="4 3"
            label={{ value: "Today", position: "top", fill: "var(--viz-ink)", fontSize: 11 }}
          />
        </>
      )}
      {extraMarkers.map(({ m, row }) => (
        <ReferenceDot
          key={m.month}
          x={row.label}
          y={incomeTop(row)}
          r={5}
          fill="var(--viz-ink)"
          stroke="var(--viz-surface)"
          strokeWidth={2}
          ifOverflow="visible"
          label={{
            value: m.extras
              .map((e) => `${e.label ? `${e.label} — ` : ""}${formatCents(e.amountCents)}`)
              .join(", "),
            position: "top",
            // Lift the label above the "Today" label when they share a month.
            offset: row.label === todayLabel ? 22 : 8,
            fill: "var(--viz-ink)",
            fontSize: 11,
          }}
        />
      ))}
      <Tooltip
        content={({ active, label }) => {
          if (!active || label === undefined) return null;
          const i = rows.findIndex((r) => r.label === label);
          if (i < 0) return null;
          return <MonthTooltip month={props.months[i]} debts={props.debts} />;
        }}
        cursor={{ stroke: "var(--viz-ink-2)", strokeWidth: 1 }}
      />
    </AreaChart>
  );

  if (props.width && props.height) return chart;
  return (
    <div className="h-[420px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        {chart}
      </ResponsiveContainer>
    </div>
  );
}

export function MonthTooltip({ month, debts }: { month: ChartMonth; debts: ChartDebt[] }) {
  const sorted = [...debts].sort((a, b) => a.priority - b.priority);
  return (
    <div className="min-w-56 rounded-md border bg-background p-3 text-xs shadow-md">
      <div className="mb-2 flex items-center justify-between gap-4">
        <span className="font-semibold">{formatMonth(month.month)}</span>
        <span className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground">
          {month.kind === "actual" ? "Actual" : "Projected"}
        </span>
      </div>
      <table className="w-full tabular-nums">
        <tbody>
          <TipRow label="Bills" value={month.billsCents} />
          <TipRow label="Expenses" value={month.expensesCents} />
          {sorted.map((d) => (
            <TipRow
              key={d.id}
              label={d.name}
              value={month.debtPayments[d.id] ?? 0}
              note={`left ${formatCents(month.debtBalances[d.id] ?? 0)}`}
            />
          ))}
          <TipRow
            label={month.freeMoneyCents < 0 ? "Overspent" : "Free money"}
            value={month.freeMoneyCents}
            strong
          />
          {month.extras.map((e, i) => (
            <TipRow
              key={i}
              label={`One-off: ${e.label ?? "extra payment"}`}
              value={e.amountCents}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TipRow(props: { label: string; value: number; note?: string; strong?: boolean }) {
  return (
    <tr className={props.strong ? "font-semibold" : undefined}>
      <th scope="row" className="py-0.5 pr-3 text-left font-normal">
        {props.label}
        {props.note && (
          <span className="block text-[10px] text-muted-foreground">{props.note}</span>
        )}
      </th>
      <td className="py-0.5 text-right align-top">{formatCents(props.value)}</td>
    </tr>
  );
}

function TableView(props: { months: ChartMonth[]; debts: ChartDebt[]; rows: ChartRow[] }) {
  const sorted = [...props.debts].sort((a, b) => a.priority - b.priority);
  return (
    <div className="max-h-[420px] overflow-auto rounded-md border">
      <table className="w-full text-xs tabular-nums">
        <thead className="sticky top-0 bg-background">
          <tr className="border-b">
            <th scope="col" className="p-2 text-left">
              Month
            </th>
            <th scope="col" className="p-2 text-left">
              Type
            </th>
            <th scope="col" className="p-2 text-right">
              Bills
            </th>
            <th scope="col" className="p-2 text-right">
              Expenses
            </th>
            {sorted.map((d) => (
              <th key={d.id} scope="col" className="p-2 text-right">
                {d.name}
              </th>
            ))}
            <th scope="col" className="p-2 text-right">
              Free money
            </th>
            <th scope="col" className="p-2 text-left">
              One-off
            </th>
          </tr>
        </thead>
        <tbody>
          {props.months.map((m) => (
            <tr key={m.month} className="border-b last:border-0">
              <th scope="row" className="p-2 text-left font-normal">
                {formatMonth(m.month)}
              </th>
              <td className="p-2">{m.kind === "actual" ? "Actual" : "Projected"}</td>
              <td className="p-2 text-right">{formatCents(m.billsCents)}</td>
              <td className="p-2 text-right">{formatCents(m.expensesCents)}</td>
              {sorted.map((d) => (
                <td key={d.id} className="p-2 text-right">
                  {formatCents(m.debtPayments[d.id] ?? 0)}
                </td>
              ))}
              <td className={cn("p-2 text-right", m.freeMoneyCents < 0 && "text-destructive")}>
                {formatCents(m.freeMoneyCents)}
              </td>
              <td className="p-2">
                {m.extras
                  .map((e) => `${e.label ? `${e.label} ` : ""}${formatCents(e.amountCents)}`)
                  .join(", ")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
