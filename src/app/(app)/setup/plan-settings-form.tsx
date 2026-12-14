"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Settings } from "@/lib/budget/service";
import { centsToInput, formatCents, parseCents } from "@/lib/money";
import { saveSettingsAction } from "./actions";

export function PlanSettingsForm(props: {
  settings: Settings;
  unpaidMinimumsCents: number;
  onDraftChange: (values: Record<string, string> | null) => void;
}) {
  const initial = {
    targetCents: centsToInput(props.settings.targetCents),
    paidOffRule: props.settings.paidOffRule,
    planStartMonth: props.settings.planStartMonth,
  };
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const dirty = Object.keys(initial).some((k) => values[k] !== initial[k as keyof typeof initial]);
  const { onDraftChange } = props;

  useEffect(() => {
    onDraftChange(dirty ? values : null);
  }, [values, dirty, onDraftChange]);

  const set = (name: string, value: string) => {
    setSaved(false);
    setValues((v) => ({ ...v, [name]: value }));
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const r = await saveSettingsAction(values);
          if (r.ok) {
            const c = parseCents(values.targetCents);
            if (c !== null) setValues((v) => ({ ...v, targetCents: centsToInput(c) }));
            setErrors({});
            setSaved(true);
          } else setErrors(r.errors);
        });
      }}
    >
      <div className="flex flex-wrap gap-6">
        <div className="flex flex-col gap-1">
          <label htmlFor="targetCents" className="text-sm font-medium">
            Monthly debt target
          </label>
          <div className="relative w-40">
            <Input
              id="targetCents"
              inputMode="decimal"
              className="pr-7 text-right tabular-nums"
              value={values.targetCents}
              aria-invalid={errors.targetCents ? true : undefined}
              aria-describedby="targetCents-hint"
              onChange={(e) => set("targetCents", e.target.value)}
            />
            <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-muted-foreground">
              €
            </span>
          </div>
          <span
            id="targetCents-hint"
            className={
              errors.targetCents ? "text-xs text-destructive" : "text-xs text-muted-foreground"
            }
          >
            {errors.targetCents ??
              `At least ${formatCents(props.unpaidMinimumsCents)} (sum of minimum payments).`}
          </span>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="planStartMonth" className="text-sm font-medium">
            Plan start month
          </label>
          <Input
            id="planStartMonth"
            type="month"
            className="w-44"
            value={values.planStartMonth}
            onChange={(e) => set("planStartMonth", e.target.value)}
          />
          <span className="text-xs text-muted-foreground">
            Debt balances above are as of the start of this month.
          </span>
          {errors.planStartMonth && (
            <span className="text-xs text-destructive">{errors.planStartMonth}</span>
          )}
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">When a debt is paid off, its money…</legend>
        {[
          {
            value: "rollover",
            label: "Rolls into the next debt",
            hint: "Pay off the rest faster.",
          },
          {
            value: "release",
            label: "Is released as free money",
            hint: "Other debts keep their current payments.",
          },
        ].map((o) => (
          <label key={o.value} className="flex items-start gap-2 text-sm">
            <input
              type="radio"
              name="paidOffRule"
              value={o.value}
              checked={values.paidOffRule === o.value}
              onChange={() => set("paidOffRule", o.value)}
              className="mt-1"
            />
            <span>
              {o.label} <span className="text-muted-foreground">— {o.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending || !dirty}>
          Save plan
        </Button>
        {saved && !dirty && (
          <span role="status" className="text-sm text-muted-foreground">
            Saved.
          </span>
        )}
      </div>
    </form>
  );
}
