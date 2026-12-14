"use client";

import { Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { BudgetSummaryCard } from "@/components/budget-summary";
import { ConfirmButton } from "@/components/confirm-button";
import { type FieldDef, ItemRow } from "@/components/item-row";
import { SortableList } from "@/components/sortable-list";
import type { CategoryRow, DebtRow, IncomeRow, Settings } from "@/lib/budget/service";
import { lowMinimumWarning, summarize } from "@/lib/budget/rules";
import { centsToInput, formatCents, parseCents, parseRateBp, rateBpToInput } from "@/lib/money";
import {
  deleteCategoryAction,
  deleteDebtAction,
  deleteIncomeAction,
  reorderCategoriesAction,
  reorderDebtsAction,
  saveCategoryAction,
  saveDebtAction,
  saveIncomeAction,
} from "./actions";
import { PlanSettingsForm } from "./plan-settings-form";

type Group = "bills" | "expenses";
type Drafts = Record<string, Record<string, string> | null>;

const incomeFields: FieldDef[] = [
  { name: "name", label: "Name", className: "w-48" },
  { name: "amountCents", label: "Monthly amount", kind: "amount", suffix: "€" },
];

const categoryFields: FieldDef[] = [
  { name: "name", label: "Name", className: "w-48" },
  {
    name: "group",
    label: "Group",
    kind: "select",
    className: "w-32",
    options: [
      { value: "bills", label: "Bills" },
      { value: "expenses", label: "Expenses" },
    ],
  },
  { name: "amountCents", label: "Monthly amount", kind: "amount", suffix: "€" },
];

const debtFields: FieldDef[] = [
  { name: "name", label: "Name", className: "w-44" },
  { name: "startBalanceCents", label: "Balance at plan start", kind: "amount", suffix: "€" },
  { name: "rateBp", label: "Interest rate", kind: "amount", suffix: "%", className: "w-28" },
  { name: "minPaymentCents", label: "Minimum payment", kind: "amount", suffix: "€" },
];

function debtWarning(v: Record<string, string>) {
  const startBalanceCents = parseCents(v.startBalanceCents ?? "");
  const rateBp = parseRateBp(v.rateBp ?? "");
  const minPaymentCents = parseCents(v.minPaymentCents ?? "");
  if (
    startBalanceCents === null ||
    rateBp === null ||
    minPaymentCents === null ||
    startBalanceCents <= 0
  )
    return undefined;
  return lowMinimumWarning({ startBalanceCents, rateBp, minPaymentCents });
}

export function SetupView(props: {
  settings: Settings;
  income: IncomeRow[];
  categories: CategoryRow[];
  debts: DebtRow[];
  unpaidMinimumsCents: number;
}) {
  const [drafts, setDrafts] = useState<Drafts>({});
  // Rows report their unsaved values here so the summary updates while typing.
  // The identity check keeps repeated reports from re-rendering.
  const draftFor = (key: string) => (values: Record<string, string> | null) =>
    setDrafts((d) => (d[key] === values ? d : { ...d, [key]: values }));

  const liveSummary = useMemo(() => {
    const amountOr = (text: string | undefined, fallback: number) => {
      const c = text === undefined ? null : parseCents(text);
      return c === null || c < 0 ? fallback : c;
    };
    const income = props.income.map((i) => ({
      amountCents: amountOr(drafts[`income-${i.id}`]?.amountCents, i.amountCents),
    }));
    const categories = props.categories.map((c) => {
      const d = drafts[`category-${c.id}`];
      return {
        group: ((d?.group as Group) ?? c.group) as Group,
        amountCents: amountOr(d?.amountCents, c.amountCents),
      };
    });
    const targetCents = amountOr(drafts.settings?.targetCents, props.settings.targetCents);
    return summarize({ income, categories, targetCents });
  }, [drafts, props.income, props.categories, props.settings.targetCents]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Setup</h1>
      <div className="sticky top-0 z-20 bg-background/95 py-2 backdrop-blur">
        <BudgetSummaryCard summary={liveSummary} />
      </div>

      <Section title="Income" description="Monthly income after tax.">
        <ul className="divide-y">
          {props.income.map((i) => (
            <li key={i.id}>
              <ItemRow
                mode="edit"
                fields={incomeFields}
                initial={{ name: i.name, amountCents: centsToInput(i.amountCents) }}
                onSave={(v) => saveIncomeAction(v, i.id)}
                onDraftChange={draftFor(`income-${i.id}`)}
                trailing={<DeleteButton what={i.name} onConfirm={() => deleteIncomeAction(i.id)} />}
              />
            </li>
          ))}
        </ul>
        <ItemRow
          mode="add"
          addLabel="Add income"
          fields={incomeFields}
          initial={{ name: "", amountCents: "" }}
          onSave={(v) => saveIncomeAction(v)}
        />
      </Section>

      <Section
        title="Bills and expenses"
        description="Your own categories. Bills are fixed costs; expenses are everyday spending."
      >
        {(["bills", "expenses"] as const).map((group) => {
          const items = props.categories.filter((c) => c.group === group);
          return (
            <div key={group} className="mb-4">
              <h3 className="text-sm font-medium">
                {group === "bills" ? "Bills" : "Expenses"}{" "}
                <span className="font-normal text-muted-foreground tabular-nums">
                  {formatCents(
                    group === "bills" ? liveSummary.billsCents : liveSummary.expensesCents,
                  )}
                </span>
              </h3>
              {items.length === 0 && (
                <p className="py-2 text-sm text-muted-foreground">No {group} yet.</p>
              )}
              <SortableList
                items={items}
                itemLabel={(c) => c.name}
                onReorder={(ids) => {
                  const other = props.categories.filter((c) => c.group !== group).map((c) => c.id);
                  reorderCategoriesAction(
                    group === "bills" ? [...ids, ...other] : [...other, ...ids],
                  );
                }}
                renderItem={(c, handle) => (
                  <ItemRow
                    mode="edit"
                    fields={categoryFields}
                    initial={{
                      name: c.name,
                      group: c.group,
                      amountCents: centsToInput(c.amountCents),
                    }}
                    onSave={(v) => saveCategoryAction(v, c.id)}
                    onDraftChange={draftFor(`category-${c.id}`)}
                    leading={handle.dragHandle}
                    trailing={
                      <>
                        {handle.moveButtons}
                        <DeleteButton what={c.name} onConfirm={() => deleteCategoryAction(c.id)} />
                      </>
                    }
                  />
                )}
              />
            </div>
          );
        })}
        <ItemRow
          mode="add"
          addLabel="Add category"
          fields={categoryFields}
          initial={{ name: "", group: "bills", amountCents: "" }}
          onSave={(v) => saveCategoryAction(v)}
        />
      </Section>

      <Section
        title="Debts"
        description="In payoff order: money above the minimums goes to the top debt first. Drag or use the arrows to reorder."
      >
        {props.debts.length === 0 && (
          <p className="py-2 text-sm text-muted-foreground">No debts yet.</p>
        )}
        <SortableList
          items={props.debts}
          itemLabel={(d) => d.name}
          onReorder={(ids) => reorderDebtsAction(ids)}
          renderItem={(d, handle) => (
            <ItemRow
              mode="edit"
              fields={debtFields}
              initial={{
                name: d.name,
                startBalanceCents: centsToInput(d.startBalanceCents),
                rateBp: rateBpToInput(d.rateBp),
                minPaymentCents: centsToInput(d.minPaymentCents),
              }}
              onSave={(v) => saveDebtAction(v, d.id)}
              liveWarning={debtWarning}
              leading={handle.dragHandle}
              trailing={
                <>
                  {handle.moveButtons}
                  <DeleteButton
                    what={d.name}
                    extra="All payments logged for this debt will be deleted too."
                    onConfirm={() => deleteDebtAction(d.id)}
                  />
                </>
              }
            />
          )}
        />
        <ItemRow
          mode="add"
          addLabel="Add debt"
          fields={debtFields}
          initial={{ name: "", startBalanceCents: "", rateBp: "", minPaymentCents: "" }}
          onSave={(v) => saveDebtAction(v)}
          liveWarning={debtWarning}
        />
      </Section>

      <Section title="Plan" description="Your monthly debt target and how freed-up money is used.">
        <PlanSettingsForm
          settings={props.settings}
          unpaidMinimumsCents={props.unpaidMinimumsCents}
          onDraftChange={draftFor("settings")}
        />
      </Section>
    </div>
  );
}

function Section(props: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border p-4" aria-label={props.title}>
      <h2 className="text-lg font-semibold">{props.title}</h2>
      <p className="mb-2 text-sm text-muted-foreground">{props.description}</p>
      {props.children}
    </section>
  );
}

function DeleteButton(props: { what: string; extra?: string; onConfirm: () => void }) {
  return (
    <ConfirmButton
      label={<Trash2 />}
      ariaLabel={`Delete ${props.what}`}
      title={`Delete ${props.what}?`}
      description={`This cannot be undone.${props.extra ? ` ${props.extra}` : ""}`}
      onConfirm={props.onConfirm}
    />
  );
}
